const API_URL = 'https://naija-kitchen-api.onrender.com/';

// the login details are kept in the browser with localStorage
function getToken(){
    return localStorage.getItem('token');
}

function getUser(){
    const saved = localStorage.getItem('user');
    if(saved){
        return JSON.parse(saved);
    }
    return null;
}

function logout(){
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('cart');
    window.location.href = 'login.html';
}

// one function for all the calls to the server, so i don't repeat the fetch code
function callApi(path, method, body){
    const headers = {};
    const token = getToken();
    if(token){
        headers['Authorization'] = 'Bearer ' + token;
    }

    let sendBody;
    if(body instanceof FormData){
        sendBody = body;
    }else if(body){
        headers['Content-Type'] = 'application/json';
        sendBody = JSON.stringify(body);
    }

    return fetch(API_URL + path,{
        method: method || 'GET',
        headers: headers,
        body: sendBody
    })
    .then(response=>{
        // token missing or expired, go and login again
        if(response.status === 401 && path !== 'login'){
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = 'login.html';
        }
        return response.json();
    })
}

function hasError(result){
    return result.error || result.errors;
}

// the server sends either {error:'...'} or {errors:[{msg:'...'}]}
function errorText(result){
    if(result.errors){
        return result.errors.map(e => e.msg).join(', ');
    }
    return result.error || 'Something went wrong';
}

// stops html typed in a name from running on the page
function clean(text){
    return String(text)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}

function money(amount){
    return '₦' + Number(amount).toLocaleString();
}

function statusBadge(status){
    let colour = 'bg-secondary';
    if(status === 'Pending') colour = 'bg-warning text-dark';
    if(status === 'Preparing') colour = 'bg-info text-dark';
    if(status === 'Delivered') colour = 'bg-success';
    return '<span class="badge ' + colour + '">' + clean(status) + '</span>';
}

// shows a green or red message in the box with id="message"
function showMessage(text, type){
    document.getElementById('message').innerHTML =
        '<div class="alert alert-' + type + '">' + clean(text) + '</div>';
}

function showServerProblem(){
    showMessage('Cannot reach the server. Is it running?','danger');
}

// hides the navbar links that this person should not see
function setupNavbar(){
    const user = getUser();
    const isAdmin = user && user.role === 'admin';

    hideAll('.admin-only', !isAdmin);
    hideAll('.customer-only', !user || isAdmin);
    hideAll('.not-admin', isAdmin);
    hideAll('.guest-only', user);
    hideAll('.user-only', !user);

    const emailBox = document.getElementById('userEmail');
    if(emailBox && user){
        emailBox.textContent = user.email;
    }
}

function hideAll(selector, condition){
    if(condition){
        document.querySelectorAll(selector).forEach(el => el.classList.add('d-none'));
    }
}
