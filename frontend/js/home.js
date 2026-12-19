setupNavbar();
getPopular();

// shows 4 meals that are available
function getPopular(){
    callApi('menu')
    .then(result=>{
        const meals = result.data.filter(item => item.is_available).slice(0,4);

        if(meals.length === 0){
            document.getElementById('popularSection').classList.add('d-none');
            return;
        }

        let cards = '';
        meals.forEach(item=>{
            let picture = '<div class="food-picture bg-light border-bottom d-flex align-items-center justify-content-center text-muted">No photo</div>';
            if(item.image_url){
                picture = '<img src="' + clean(item.image_url) + '" class="food-picture" alt="' + clean(item.name) + '">';
            }
            cards += `
            <div class="col-6 col-md-3">
              <a href="index.html" class="text-decoration-none text-dark">
                <div class="card h-100 shadow-sm">
                  ${picture}
                  <div class="card-body">
                    <h6 class="card-title mb-1">${clean(item.name)}</h6>
                    <p class="fw-bold mb-0">${money(item.price)}</p>
                  </div>
                </div>
              </a>
            </div>`;
        });
        document.getElementById('popular').innerHTML = cards;
    })
    .catch(error=>{
        document.getElementById('popularSection').classList.add('d-none');
    })
}
