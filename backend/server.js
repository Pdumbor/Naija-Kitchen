import 'dotenv/config';
import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import multer from 'multer';
import { createClient } from '@supabase/supabase-js';
import { validationResult } from 'express-validator';
import { validate } from './models/validation.js';

const app = express();
app.use(bodyParser.urlencoded({extended:true}));
app.use(bodyParser.json());
app.use(cors());

// the keys are in the .env file, not here
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

// for the food photo, the file stays in memory then goes to supabase storage
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {fileSize: 2 * 1024 * 1024}
});


//////login check functions

// checks that the user sent a valid token
async function checkLogin(req,resp,next){
    const header = req.headers.authorization || '';
    const token = header.replace('Bearer ','');
    if(!token){
        return resp.status(401).json({error:'Please log in first'});
    }

    const {data, error} = await supabase.auth.getUser(token);
    if(error || !data.user){
        return resp.status(401).json({error:'Please log in again'});
    }

    req.user = {
        id: data.user.id,
        email: data.user.email,
        role: data.user.app_metadata.role || 'customer'
    };
    next();
}

// use after checkLogin, only lets the admin pass
function checkAdmin(req,resp,next){
    if(req.user.role !== 'admin'){
        return resp.status(403).json({error:'Only the admin can do this'});
    }
    next();
}


app.get('/',(req,resp) =>{
    resp.send("Food Ordering API is running");
})


//////auth API start here

app.post('/signup', validate('signup'), async(req,resp)=>{
    const errors = validationResult(req);
    if(!errors.isEmpty()){
        return resp.status(422).json({errors:errors.array()});
    }

    const {data, error} = await supabase.auth.admin.createUser({
        email: req.body.email,
        password: req.body.password,
        email_confirm: true,
        user_metadata: {full_name: req.body.full_name},
        app_metadata: {role: 'customer'}
    });
    if(error){
        return resp.status(422).json({error:error.message});
    }

    return resp.status(201).json({message:'Account created, you can log in now'});
})

app.post('/login', validate('login'), async(req,resp)=>{
    const errors = validationResult(req);
    if(!errors.isEmpty()){
        return resp.status(422).json({errors:errors.array()});
    }

    // a new client just for login, so the main one is not affected
    const loginClient = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    const {data, error} = await loginClient.auth.signInWithPassword({
        email: req.body.email,
        password: req.body.password
    });
 if(error){
    console.log('Login error:', error.message);
    return resp.status(401).json({error:'Wrong email or password'});
}
    return resp.json({
        message:'Login Successful',
        token: data.session.access_token,
        user:{
            id: data.user.id,
            email: data.user.email,
            full_name: data.user.user_metadata.full_name,
            role: data.user.app_metadata.role || 'customer'
        }
    })
})


//////menu API start here

// anyone can see the menu, ?category= and ?search= are optional
app.get('/menu', async(req,resp)=>{
    let query = supabase
    .from('menu_items')
    .select('*')
    .order('created_at',{ascending:false});

    if(req.query.category){
        query = query.ilike('category', req.query.category);
    }
    if(req.query.search){
        query = query.ilike('name', '%' + req.query.search + '%');
    }

    const {data, error} = await query;
    if(error){
        return resp.status(422).json({error:error.message});
    }

    return resp.json({data:data});
})

app.post('/menu', checkLogin, checkAdmin, validate('menuitem'), async(req,resp)=>{
    const errors = validationResult(req);
    if(!errors.isEmpty()){
        return resp.status(422).json({errors:errors.array()});
    }

    const {data, error} = await supabase
    .from('menu_items')
    .insert({
        'name':req.body.name,
        'price':req.body.price,
        'category':req.body.category
    })
    .select()
    .single();

    if(error){
        return resp.status(422).json({error:error.message});
    }

    return resp.status(201).json(data);
})

app.patch('/menu/:id', checkLogin, checkAdmin, validate('menuedit'), async(req,resp)=>{
    const errors = validationResult(req);
    if(!errors.isEmpty()){
        return resp.status(422).json({errors:errors.array()});
    }

    // only update the fields that were sent
    const changes = {};
    if(req.body.name !== undefined) changes.name = req.body.name;
    if(req.body.price !== undefined) changes.price = req.body.price;
    if(req.body.category !== undefined) changes.category = req.body.category;
    if(req.body.is_available !== undefined) changes.is_available = req.body.is_available;

    if(Object.keys(changes).length === 0){
        return resp.status(422).json({error:'Nothing to update'});
    }

    const {data, error} = await supabase
    .from('menu_items')
    .update(changes)
    .eq('id',req.params.id)
    .select();

    if(error){
        return resp.status(422).json({error:error.message});
    }
    if(data.length === 0){
        return resp.status(404).json({error:'Menu item does not exist'});
    }

    return resp.json(data[0]);
})

app.delete('/menu/:id', checkLogin, checkAdmin, async(req,resp)=>{
    const {data, error} = await supabase
    .from('menu_items')
    .delete()
    .eq('id',req.params.id)
    .select();

    if(error){
        return resp.status(422).json({error:error.message});
    }
    if(data.length === 0){
        return resp.status(404).json({error:'Menu item does not exist'});
    }

    return resp.json({message:'Menu item deleted'});
})

// upload the food photo (form-data, field name is image)
app.post('/menu/:id/image', checkLogin, checkAdmin, upload.single('image'), async(req,resp)=>{
    if(!req.file){
        return resp.status(422).json({error:'Choose a photo first'});
    }
    if(req.file.mimetype !== 'image/jpeg' && req.file.mimetype !== 'image/png'){
        return resp.status(422).json({error:'Only JPG or PNG photos are allowed'});
    }

    // make sure the item is there
    const found = await supabase
    .from('menu_items')
    .select('id')
    .eq('id',req.params.id);

    if(found.error){
        return resp.status(422).json({error:found.error.message});
    }
    if(found.data.length === 0){
        return resp.status(404).json({error:'Menu item does not exist'});
    }

    const extension = req.file.mimetype === 'image/png' ? 'png' : 'jpg';
    const fileName = req.params.id + '-' + Date.now() + '.' + extension;

    const uploaded = await supabase
    .storage
    .from('food-images')
    .upload(fileName, req.file.buffer, {contentType:req.file.mimetype});

    if(uploaded.error){
        return resp.status(422).json({error:uploaded.error.message});
    }

    const link = supabase.storage.from('food-images').getPublicUrl(fileName);

    const {data, error} = await supabase
    .from('menu_items')
    .update({image_url:link.data.publicUrl})
    .eq('id',req.params.id)
    .select()
    .single();

    if(error){
        return resp.status(422).json({error:error.message});
    }

    return resp.json(data);
})


//////orders API start here

// takes the list of items from the customer, gets the real prices
// from the database and works out the total
async function buildOrderLines(items){
    const ids = items.map(item => item.item_id);

    const {data, error} = await supabase
    .from('menu_items')
    .select('*')
    .in('id',ids);

    if(error){
        return {error:error.message};
    }

    const lines = [];
    let total = 0;

    for(const item of items){
        const food = data.find(f => f.id === item.item_id);
        if(!food){
            return {error:'Menu item does not exist'};
        }
        if(!food.is_available){
            return {error:'Not available right now: ' + food.name};
        }

        const quantity = Number(item.quantity);
        lines.push({
            item_id: food.id,
            name: food.name,
            price: food.price,
            quantity: quantity
        });
        total += food.price * quantity;
    }

    return {lines:lines, total:Math.round(total * 100) / 100};
}

app.post('/orders', checkLogin, validate('order'), async(req,resp)=>{
    const errors = validationResult(req);
    if(!errors.isEmpty()){
        return resp.status(422).json({errors:errors.array()});
    }
    if(req.user.role === 'admin'){
        return resp.status(403).json({error:'The admin cannot place orders'});
    }

    const result = await buildOrderLines(req.body.items);
    if(result.error){
        return resp.status(422).json({error:result.error});
    }

    const {data, error} = await supabase
    .from('orders')
    .insert({
        'customer_id':req.user.id,
        'items':result.lines,
        'total':result.total,
        'address':req.body.address.trim(),
        'phone':req.body.phone,
        'status':'Pending'
    })
    .select()
    .single();

    if(error){
        return resp.status(422).json({error:error.message});
    }

    return resp.status(201).json(data);
})

// customer sees only his own orders, admin sees all
app.get('/orders', checkLogin, async(req,resp)=>{
    let query = supabase
    .from('orders')
    .select('*')
    .order('created_at',{ascending:false});

    if(req.user.role !== 'admin'){
        query = query.eq('customer_id',req.user.id);
    }

    const {data, error} = await query;
    if(error){
        return resp.status(422).json({error:error.message});
    }

    // the admin also needs to know who ordered
    if(req.user.role === 'admin'){
        const users = await supabase.auth.admin.listUsers({perPage:1000});
        const userList = users.data.users || [];
        data.forEach(order => {
            const owner = userList.find(u => u.id === order.customer_id);
            order.customer_email = owner ? owner.email : '';
        });
    }

    return resp.json({data:data});
})

// customer changes his order, only while it is Pending
app.patch('/orders/:id', checkLogin, validate('orderedit'), async(req,resp)=>{
    const errors = validationResult(req);
    if(!errors.isEmpty()){
        return resp.status(422).json({errors:errors.array()});
    }

    const found = await supabase
    .from('orders')
    .select('*')
    .eq('id',req.params.id)
    .eq('customer_id',req.user.id);

    if(found.error){
        return resp.status(422).json({error:found.error.message});
    }
    if(found.data.length === 0){
        return resp.status(404).json({error:'Order not found'});
    }
    if(found.data[0].status !== 'Pending'){
        return resp.status(422).json({error:'Only Pending orders can be changed'});
    }

    const changes = {};
    if(req.body.items !== undefined){
        const result = await buildOrderLines(req.body.items);
        if(result.error){
            return resp.status(422).json({error:result.error});
        }
        changes.items = result.lines;
        changes.total = result.total;
    }
    if(req.body.address !== undefined) changes.address = req.body.address.trim();
    if(req.body.phone !== undefined) changes.phone = req.body.phone;

    if(Object.keys(changes).length === 0){
        return resp.status(422).json({error:'Nothing to update'});
    }

    // .eq('status','Pending') again, in case the admin changed it a second ago
    const {data, error} = await supabase
    .from('orders')
    .update(changes)
    .eq('id',req.params.id)
    .eq('status','Pending')
    .select();

    if(error){
        return resp.status(422).json({error:error.message});
    }
    if(data.length === 0){
        return resp.status(422).json({error:'Only Pending orders can be changed'});
    }

    return resp.json(data[0]);
})

// customer cancels his order, only while it is Pending
app.patch('/orders/:id/cancel', checkLogin, async(req,resp)=>{
    const found = await supabase
    .from('orders')
    .select('*')
    .eq('id',req.params.id)
    .eq('customer_id',req.user.id);

    if(found.error){
        return resp.status(422).json({error:found.error.message});
    }
    if(found.data.length === 0){
        return resp.status(404).json({error:'Order not found'});
    }
    if(found.data[0].status !== 'Pending'){
        return resp.status(422).json({error:'Only Pending orders can be cancelled'});
    }

    const {data, error} = await supabase
    .from('orders')
    .update({status:'Cancelled'})
    .eq('id',req.params.id)
    .eq('status','Pending')
    .select();

    if(error){
        return resp.status(422).json({error:error.message});
    }
    if(data.length === 0){
        return resp.status(422).json({error:'Only Pending orders can be cancelled'});
    }

    return resp.json(data[0]);
})

// admin moves the order to Preparing, Delivered and so on
app.patch('/orders/:id/status', checkLogin, checkAdmin, validate('status'), async(req,resp)=>{
    const errors = validationResult(req);
    if(!errors.isEmpty()){
        return resp.status(422).json({errors:errors.array()});
    }

    const found = await supabase
    .from('orders')
    .select('*')
    .eq('id',req.params.id);

    if(found.error){
        return resp.status(422).json({error:found.error.message});
    }
    if(found.data.length === 0){
        return resp.status(404).json({error:'Order not found'});
    }
    if(found.data[0].status === 'Cancelled'){
        return resp.status(422).json({error:'A cancelled order cannot be changed'});
    }

    const {data, error} = await supabase
    .from('orders')
    .update({status:req.body.status})
    .eq('id',req.params.id)
    .select()
    .single();

    if(error){
        return resp.status(422).json({error:error.message});
    }

    return resp.json(data);
})


// catches errors from multer (for example a photo bigger than 2MB)
app.use((err,req,resp,next)=>{
    if(err.code === 'LIMIT_FILE_SIZE'){
        return resp.status(422).json({error:'Photo must be 2MB or less'});
    }
    console.log(err);
    return resp.status(500).json({error:'Something went wrong on the server'});
})

const port = process.env.PORT || 3000;
app.listen(port,()=>{
    console.log("Server App running on http://localhost:" + port);
})
