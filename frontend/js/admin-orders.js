const user = getUser();
if(!user){
    window.location.href = 'login.html';
}else if(user.role !== 'admin'){
    window.location.href = 'index.html';
}

setupNavbar();

let allOrders = [];

getOrders();

function getOrders(){
    callApi('orders')
    .then(result=>{
        allOrders = result.data;
        showOrders();
    })
    .catch(error=>{
        showServerProblem();
    })
}

// shows the orders, using the status dropdown as a filter
function showOrders(){
    const filter = document.getElementById('statusFilter').value;

    let orders = allOrders;
    if(filter){
        orders = allOrders.filter(order => order.status === filter);
    }

    if(orders.length === 0){
        document.getElementById('orderList').innerHTML = '<p class="text-muted">No orders to show.</p>';
        return;
    }

    let cards = '';
    orders.forEach(order=>{
        let items = '';
        order.items.forEach(line=>{
            items += '<li>' + line.quantity + ' x ' + clean(line.name) + '</li>';
        });

        // the buttons depend on the status of the order
        let buttons = '';
        if(order.status === 'Pending'){
            buttons = `
            <button class="btn btn-info btn-sm" onclick="changeStatus('${order.id}','Preparing')">Mark Preparing</button>
            <button class="btn btn-success btn-sm" onclick="changeStatus('${order.id}','Delivered')">Mark Delivered</button>
            <button class="btn btn-outline-danger btn-sm" onclick="changeStatus('${order.id}','Cancelled')">Cancel</button>`;
        }
        if(order.status === 'Preparing'){
            buttons = `
            <button class="btn btn-success btn-sm" onclick="changeStatus('${order.id}','Delivered')">Mark Delivered</button>
            <button class="btn btn-outline-danger btn-sm" onclick="changeStatus('${order.id}','Cancelled')">Cancel</button>`;
        }

        cards += `
        <div class="card shadow-sm mb-3">
          <div class="card-body">
            <div class="d-flex justify-content-between mb-2">
              <strong>${new Date(order.created_at).toLocaleString()}</strong>
              ${statusBadge(order.status)}
            </div>
            <p class="mb-1 small">Customer: ${clean(order.customer_email || '')}</p>
            <ul class="mb-2">${items}</ul>
            <p class="mb-1"><strong>Total: ${money(order.total)}</strong></p>
            <p class="mb-1 small">Address: ${clean(order.address)}</p>
            <p class="mb-2 small">Phone: ${clean(order.phone)}</p>
            ${buttons}
          </div>
        </div>`;
    });
    document.getElementById('orderList').innerHTML = cards;
}

function changeStatus(id, status){
    callApi('orders/' + id + '/status','PATCH',{status:status})
    .then(result=>{
        if(hasError(result)){
            showMessage(errorText(result),'danger');
        }else{
            showMessage('Order is now ' + status,'success');
        }
        getOrders();
    })
    .catch(error=>{
        showServerProblem();
    })
}
