const express = require('express');
const user = require('../models/user.model');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
router.post('/register',async(req,res)=>{
      let {username,email,password} = req.body;
      const User = await user.findOne({email});
      if(User)
      {
        return res.status(400).json({message:'user already exists'});
      }
      let hashpassword = await bcrypt.hash(password,10);

      const newUser = await user.create({username,email,password: hashpassword});
      let token = jwt.sign({id:newUser._id},process.env.JWT_SECRET,{expiresIn:'1h'});
      res.cookie('token',token,{httpOnly:true});
      res.status(201).json({message:'user created successfully'});


});
module.exports = router;