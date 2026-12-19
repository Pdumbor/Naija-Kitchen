setupNavbar();

function login(e){
    e.preventDefault();

    const form = document.getElementById('loginForm');
    const formdata = new FormData(form);
    const data = Object.fromEntries(formdata.entries());

    callApi('login','POST',data)
    .then(result=>{
        if(hasError(result)){
            showMessage(errorText(result),'danger');
            return;
        }
        localStorage.setItem('token',result.token);
        localStorage.setItem('user',JSON.stringify(result.user));
        window.location.href = 'index.html';
    })
    .catch(error=>{
        showServerProblem();
    })
}

function signup(e){
    e.preventDefault();

    const form = document.getElementById('signupForm');
    const formdata = new FormData(form);
    const data = Object.fromEntries(formdata.entries());

    callApi('signup','POST',data)
    .then(result=>{
        if(hasError(result)){
            showMessage(errorText(result),'danger');
            return;
        }
        form.reset();
        showMessage(result.message,'success');
        // go to the login tab
        new bootstrap.Tab(document.getElementById('login-tab')).show();
    })
    .catch(error=>{
        showServerProblem();
    })
}
