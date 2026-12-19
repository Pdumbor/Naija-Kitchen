const user = getUser();
if(!user){
    window.location.href = 'login.html';
}else if(user.role !== 'admin'){
    window.location.href = 'index.html';
}

setupNavbar();

let menuItems = [];

getMenu();

function getMenu(){
    callApi('menu')
    .then(result=>{
        menuItems = result.data;

        // the category box suggests the categories that already exist
        const categories = [];
        menuItems.forEach(item=>{
            if(!categories.includes(item.category)){
                categories.push(item.category);
            }
        });
        let options = '';
        categories.forEach(c => options += '<option value="' + clean(c) + '">');
        document.getElementById('categoryList').innerHTML = options;

        if(menuItems.length === 0){
            document.getElementById('menuTable').innerHTML =
                '<tr><td colspan="6" class="text-muted">No menu items yet.</td></tr>';
            return;
        }

        let rows = '';
        menuItems.forEach(item=>{
            let picture = '<span class="text-muted small">No photo</span>';
            if(item.image_url){
                picture = '<img src="' + clean(item.image_url) + '" alt="" style="width:60px;height:45px;object-fit:cover;" class="rounded">';
            }

            let checked = '';
            if(item.is_available){
                checked = 'checked';
            }

            rows += `
            <tr>
              <td>${picture}</td>
              <td>${clean(item.name)}</td>
              <td>${clean(item.category)}</td>
              <td>${money(item.price)}</td>
              <td>
                <div class="form-check form-switch">
                  <input class="form-check-input" type="checkbox" ${checked}
                         onchange="changeAvailable('${item.id}', this.checked)">
                </div>
              </td>
              <td>
                <button class="btn btn-outline-primary btn-sm" onclick="openForm('${item.id}')">Edit</button>
                <button class="btn btn-outline-danger btn-sm" onclick="deleteItem('${item.id}')">Delete</button>
              </td>
            </tr>`;
        });
        document.getElementById('menuTable').innerHTML = rows;
    })
    .catch(error=>{
        showServerProblem();
    })
}

// opens the window to add a new item, or to edit one if an id is given
function openForm(id){
    document.getElementById('formMessage').innerHTML = '';
    document.getElementById('itemPhoto').value = '';

    if(id){
        const item = menuItems.find(m => m.id === id);
        document.getElementById('formTitle').textContent = 'Edit item';
        document.getElementById('itemId').value = item.id;
        document.getElementById('itemName').value = item.name;
        document.getElementById('itemPrice').value = item.price;
        document.getElementById('itemCategory').value = item.category;
    }else{
        document.getElementById('formTitle').textContent = 'Add new item';
        document.getElementById('itemId').value = '';
        document.getElementById('itemName').value = '';
        document.getElementById('itemPrice').value = '';
        document.getElementById('itemCategory').value = '';
    }

    new bootstrap.Modal(document.getElementById('itemModal')).show();
}

function formError(text){
    document.getElementById('formMessage').innerHTML =
        '<div class="alert alert-danger">' + clean(text) + '</div>';
}

function finishSave(){
    bootstrap.Modal.getInstance(document.getElementById('itemModal')).hide();
    showMessage('Saved','success');
    getMenu();
}

function saveItem(){
    const id = document.getElementById('itemId').value;
    const data = {
        name: document.getElementById('itemName').value,
        price: Number(document.getElementById('itemPrice').value),
        category: document.getElementById('itemCategory').value
    };

    // check the photo before sending it
    const photo = document.getElementById('itemPhoto').files[0];
    if(photo){
        if(photo.type !== 'image/jpeg' && photo.type !== 'image/png'){
            formError('The photo must be JPG or PNG');
            return;
        }
        if(photo.size > 2 * 1024 * 1024){
            formError('The photo must be 2MB or less');
            return;
        }
    }

    let request;
    if(id){
        request = callApi('menu/' + id,'PATCH',data);
    }else{
        request = callApi('menu','POST',data);
    }

    request
    .then(result=>{
        if(hasError(result)){
            formError(errorText(result));
            return;
        }

        if(!photo){
            finishSave();
            return;
        }

        // the item is saved, now send the photo
        const form = new FormData();
        form.append('image',photo);
        return callApi('menu/' + result.id + '/image','POST',form)
        .then(photoResult=>{
            if(hasError(photoResult)){
                formError('Item saved but the photo failed: ' + errorText(photoResult));
                getMenu();
                return;
            }
            finishSave();
        });
    })
    .catch(error=>{
        formError('Cannot reach the server. Is it running?');
    })
}

function changeAvailable(id, available){
    callApi('menu/' + id,'PATCH',{is_available:available})
    .then(result=>{
        if(hasError(result)){
            showMessage(errorText(result),'danger');
        }
        getMenu();
    })
    .catch(error=>{
        showServerProblem();
    })
}

function deleteItem(id){
    if(!window.confirm('Do you want to delete this item?')){
        return;
    }

    callApi('menu/' + id,'DELETE')
    .then(result=>{
        if(hasError(result)){
            showMessage(errorText(result),'danger');
        }else{
            showMessage('Item deleted','success');
        }
        getMenu();
    })
    .catch(error=>{
        showServerProblem();
    })
}
