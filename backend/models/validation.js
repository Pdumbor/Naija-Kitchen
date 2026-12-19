import { body } from "express-validator";

// phone must be 11 digits like 08012345678
const phoneRule = /^0[789][01]\d{8}$/;

export const validate=(method)=>{
    switch(method){
        case 'signup':{
            return[
                body('full_name','Full name is compulsory').trim().notEmpty(),
                body('email','Enter a valid email').isEmail(),
                body('password','Password must be at least 6 characters').isLength({min:6})
            ]
        }
        case 'login':{
            return[
                body('email','Enter a valid email').isEmail(),
                body('password','Password is compulsory').notEmpty()
            ]
        }
        case 'menuitem':{
            return[
                body('name','Name is compulsory').trim().notEmpty(),
                body('price','Price must be more than 0').isFloat({gt:0}),
                body('category','Category is compulsory').trim().notEmpty()
            ]
        }
        case 'menuedit':{
            return[
                body('name','Name cannot be empty').optional().trim().notEmpty(),
                body('price','Price must be more than 0').optional().isFloat({gt:0}),
                body('category','Category cannot be empty').optional().trim().notEmpty(),
                body('is_available','is_available must be true or false').optional().isBoolean()
            ]
        }
        case 'order':{
            return[
                body('items','Add at least one item').isArray({min:1}),
                body('items.*.item_id','Invalid item').isUUID(),
                body('items.*.quantity','Quantity must be a whole number of 1 or more').isInt({min:1}),
                body('address','Address must be at least 10 characters').trim().isLength({min:10}),
                body('phone','Phone must be an 11 digit Nigerian number').matches(phoneRule)
            ]
        }
        case 'orderedit':{
            return[
                body('items','Add at least one item').optional().isArray({min:1}),
                body('items.*.item_id','Invalid item').isUUID(),
                body('items.*.quantity','Quantity must be a whole number of 1 or more').isInt({min:1}),
                body('address','Address must be at least 10 characters').optional().trim().isLength({min:10}),
                body('phone','Phone must be an 11 digit Nigerian number').optional().matches(phoneRule)
            ]
        }
        case 'status':{
            return[
                body('status','Status must be Pending, Preparing, Delivered or Cancelled')
                    .isIn(['Pending','Preparing','Delivered','Cancelled'])
            ]
        }
    }
}
