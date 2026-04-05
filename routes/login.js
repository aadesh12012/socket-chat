const express = require('express');
const user = require('../models/user.model');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const router = express.Router();

router.post('/login',async(req,res)=>{
      let {email,password} = req.body;
      const User = await user.findOne({email});
      if(!User)
      {
        return res.status(404).json({message:'user not found'});
      }
      const isMatch = await bcrypt.compare(password, User.password);
      if(!isMatch)
      {
        return res.status(401).json({message:'invalid password'});
      }
      let token = jwt.sign({id:User._id},process.env.JWT_SECRET,{expiresIn:'7d'});
      res.cookie('token',token,{httpOnly:true});
      res.status(200).json({
        message:'user logged in successfully',
        user: { _id: User._id, username: User.username, email: User.email }
      });
});
module.exports = router;