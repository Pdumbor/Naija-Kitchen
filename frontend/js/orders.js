const user = getUser();
if(!user){
    window.location.href = 'login.html';
}else if(user.role === 'admin'){
    window.location.href = 'admin-orders.html';
}

setupNavbar();

let myOrders = [];

// the order that is being edited and its items
let editingId = '';
let editLines = [];

getOrders();

function getOrders(){
    callApi('orders')
    .then(result=>{
        myOrders = result.data;

        if(myOrders.length === 0){
            document.getElementById('orderList').innerHTML =
                '<p class="text-muted">You have not placed any order yet. <a href="index.html">Go to the menu</a></p>';
            return;
        }

        let cards = '';
        myOrders.forEach(order=>{
            let items = '';
            order.items.forEach(line=>{
                items += '<li>' + line.quantity + ' x ' + clean(line.name) + ' - ' + money(line.price * line.quantity) + '</li>';
            });

            let buttons = '';
            if(order.status === 'Pending'){
                buttons = `
                <button class="btn btn-outline-primary btn-sm" onclick="openEdit('${order.id}')">Edit</button>
                <button class="btn btn-outline-danger btn-sm" onclick="cancelOrder('${order.id}')">Cancel</button>`;
            }

            cards += `
            <div class="card shadow-sm mb-3">
              <div class="card-body">
                <div class="d-flex justify-content-between mb-2">
                  <strong>${new Date(order.created_at).toLocaleString()}</strong>
                  ${statusBadge(order.status)}
                </div>
                <ul class="mb-2">${items}</ul>
                <p class="mb-1"><strong>Total: ${money(order.total)}</strong></p>
                <p class="mb-1 small">Address: ${clean(order.address)}</p>
                <p class="mb-2 small">Phone: ${clean(order.phone)}</p>
                ${buttons}
              </div>
            </div>`;
        });
        document.getElementById('orderList').innerHTML = cards;
    })
    .catch(error=>{
        showServerProblem();
    })
}

function cancelOrder(id){
    if(!window.confirm('Do you want to cancel this order?')){
        return;
    }

    callApi('orders/' + id + '/cancel','PATCH')
    .then(result=>{
        if(hasError(result)){
            showMessage(errorText(result),'danger');
        }else{
            showMessage('Order cancelled','success');
        }
        getOrders();
    })
    .catch(error=>{
        showServerProblem();
    })
}

// opens the edit window
function openEdit(id){
    const order = myOrders.find(o => o.id === id);
    editingId = id;
    editLines = order.items.map(line => ({item_id:line.item_id, name:line.name, quantity:line.quantity}));

    document.getElementById('editAddress').value = order.address;
    document.getElementById('editPhone').value = order.phone;
    document.getElementById('editMessage').innerHTML = '';
    showEditLines();

    new bootstrap.Modal(document.getElementById('editModal')).show();
}

function showEditLines(){
    let rows = '';
    editLines.forEach((line,index)=>{
        rows += `
        <div class="d-flex align-items-center mb-2">
          <span class="flex-grow-1">${clean(line.name)}</span>
          <input type="number" min="1" step="1" class="form-control form-control-sm me-2" style="width:80px"
                 value="${line.quantity}" onchange="editLines[${index}].quantity = this.value">
          <button class="btn btn-outline-danger btn-sm" onclick="removeEditLine(${index})">Remove</button>
        </div>`;
    });
    document.getElementById('editLines').innerHTML = rows;
}

function removeEditLine(index){
    editLines.splice(index,1);
    showEditLines();
}

function saveEdit(){
    if(editLines.length === 0){
        document.getElementById('editMessage').innerHTML =
            '<div class="alert alert-danger">An order must have at least one item</div>';
        return;
    }

    const data = {
        items: editLines.map(line => ({item_id:line.item_id, quantity:line.quantity})),
        address: document.getElementById('editAddress').value,
        phone: document.getElementById('editPhone').value
    };

    callApi('orders/' + editingId,'PATCH',data)
    .then(result=>{
        if(hasError(result)){
            document.getElementById('editMessage').innerHTML =
                '<div class="alert alert-danger">' + clean(errorText(result)) + '</div>';
            return;
        }
        bootstrap.Modal.getInstance(document.getElementById('editModal')).hide();
        showMessage('Order updated','success');
        getOrders();
    })
    .catch(error=>{
        document.getElementById('editMessage').innerHTML =
            '<div class="alert alert-danger">Cannot reach the server. Is it running?</div>';
    })
}
