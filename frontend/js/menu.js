const user = getUser();
const isAdmin = user && user.role === 'admin';

// all the meals that are showing on the page
let menuItems = [];

setupNavbar();
updateCartCount();
getCategories();
getMenu();


// fills the category dropdown with the categories that exist
function getCategories(){
    callApi('menu')
    .then(result=>{
        const categories = [];
        result.data.forEach(item=>{
            if(!categories.includes(item.category)){
                categories.push(item.category);
            }
        });
        categories.sort();

        let options = '<option value="">All categories</option>';
        categories.forEach(c=>{
            options += '<option value="' + clean(c) + '">' + clean(c) + '</option>';
        });
        document.getElementById('categoryBox').innerHTML = options;
    })
    .catch(error=>{
        showServerProblem();
    })
}

// gets the menu, using the search box and the category dropdown
function getMenu(){
    const search = document.getElementById('searchBox').value.trim();
    const category = document.getElementById('categoryBox').value;

    callApi('menu?search=' + encodeURIComponent(search) + '&category=' + encodeURIComponent(category))
    .then(result=>{
        menuItems = result.data;

        if(menuItems.length === 0){
            document.getElementById('menuGrid').innerHTML =
                '<p class="text-muted">No meals found.</p>';
            return;
        }

        let cards = '';
        menuItems.forEach(item=>{
            let picture = '<div class="food-picture bg-light border-bottom d-flex align-items-center justify-content-center text-muted">No photo</div>';
            if(item.image_url){
                picture = '<img src="' + clean(item.image_url) + '" class="food-picture" alt="' + clean(item.name) + '">';
            }

            let button = '';
            if(!item.is_available){
                button = '<span class="badge bg-secondary">Not available</span>';
            }else if(!isAdmin){
                button = '<button class="btn btn-primary btn-sm" onclick="addToCart(\'' + item.id + '\')">Add to Cart</button>';
            }

            cards += `
            <div class="col-6 col-md-4 col-lg-3">
              <div class="card h-100 shadow-sm">
                ${picture}
                <div class="card-body d-flex flex-column">
                  <h6 class="card-title mb-1">${clean(item.name)}</h6>
                  <p class="text-muted small mb-1">${clean(item.category)}</p>
                  <p class="fw-bold mb-2">${money(item.price)}</p>
                  <div class="mt-auto">${button}</div>
                </div>
              </div>
            </div>`;
        });
        document.getElementById('menuGrid').innerHTML = cards;
    })
    .catch(error=>{
        showServerProblem();
    })
}


//////cart, it is saved in localStorage so it stays when the page reloads

function getCart(){
    const saved = localStorage.getItem('cart');
    if(saved){
        return JSON.parse(saved);
    }
    return [];
}

function saveCart(cart){
    localStorage.setItem('cart',JSON.stringify(cart));
    updateCartCount();
}

function updateCartCount(){
    let count = 0;
    getCart().forEach(line => count += line.quantity);
    document.getElementById('cartCount').textContent = count;
}

function addToCart(id){
    const item = menuItems.find(m => m.id === id);
    const cart = getCart();
    const line = cart.find(l => l.item_id === id);

    if(line){
        line.quantity += 1;
    }else{
        cart.push({item_id:item.id, name:item.name, price:item.price, quantity:1});
    }
    saveCart(cart);
    showMessage(item.name + ' added to cart','success');
}

// fills the cart window
function showCart(){
    const cart = getCart();
    document.getElementById('cartMessage').innerHTML = '';

    if(cart.length === 0){
        document.getElementById('cartList').innerHTML = '<p class="text-muted">Your cart is empty.</p>';
        document.getElementById('cartTotal').textContent = money(0);
        return;
    }

    let rows = '';
    let total = 0;
    cart.forEach((line,index)=>{
        total += line.price * line.quantity;
        rows += `
        <div class="d-flex align-items-center mb-2">
          <div class="flex-grow-1">
            ${clean(line.name)}<br>
            <small class="text-muted">${money(line.price)} each</small>
          </div>
          <button class="btn btn-outline-secondary btn-sm" onclick="changeQuantity(${index},-1)">-</button>
          <span class="mx-2">${line.quantity}</span>
          <button class="btn btn-outline-secondary btn-sm" onclick="changeQuantity(${index},1)">+</button>
          <button class="btn btn-outline-danger btn-sm ms-2" onclick="removeFromCart(${index})">Remove</button>
        </div>`;
    });
    document.getElementById('cartList').innerHTML = rows;
    document.getElementById('cartTotal').textContent = money(total);
}

function changeQuantity(index,change){
    const cart = getCart();
    cart[index].quantity += change;
    if(cart[index].quantity < 1){
        cart[index].quantity = 1;
    }
    saveCart(cart);
    showCart();
}

function removeFromCart(index){
    const cart = getCart();
    cart.splice(index,1);
    saveCart(cart);
    showCart();
}

function placeOrder(){
    if(!getToken()){
        window.alert('Please login to place your order');
        window.location.href = 'login.html';
        return;
    }

    const cart = getCart();
    if(cart.length === 0){
        document.getElementById('cartMessage').innerHTML =
            '<div class="alert alert-danger">Your cart is empty</div>';
        return;
    }

    // only the item id and quantity are sent, the server gets the prices itself
    const data = {
        items: cart.map(line => ({item_id:line.item_id, quantity:line.quantity})),
        address: document.getElementById('address').value,
        phone: document.getElementById('phone').value
    };

    callApi('orders','POST',data)
    .then(result=>{
        if(hasError(result)){
            document.getElementById('cartMessage').innerHTML =
                '<div class="alert alert-danger">' + clean(errorText(result)) + '</div>';
            return;
        }
        localStorage.removeItem('cart');
        updateCartCount();
        document.getElementById('address').value = '';
        document.getElementById('phone').value = '';
        bootstrap.Modal.getInstance(document.getElementById('cartModal')).hide();
        showMessage('Order placed! Total is ' + money(result.total) + '. See it in My Orders.','success');
    })
    .catch(error=>{
        document.getElementById('cartMessage').innerHTML =
            '<div class="alert alert-danger">Cannot reach the server. Is it running?</div>';
    })
}
