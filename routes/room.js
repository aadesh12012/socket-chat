const express = require('express');
const room = require('../models/room.model');
const logincheck = require('../middleware/auth');
const router = express.Router();

router.get('/rooms',logincheck,async(req,res)=>{
    const rooms = await room.find().populate("createdBy", "username");
    res.status(200).json(rooms);

});

router.post('/rooms',logincheck,async(req,res)=>{
    const {name} = req.body;
    const existingRoom = await room.findOne({name});
    if(existingRoom)
    {
        return res.status(400).json({message:'room already exists'});
    }
    const Room = await room.create({name,createdBy:req.user.id});
    res.status(201).json(Room);
});

router.post('/rooms/:id/join',logincheck,async(req,res)=>{
    const {id} = req.params;
    const Room = await room.findById(id);
    if(!Room)
    {
        return res.status(404).json({message:'room not found'});
    }
    Room.members.push(req.user.id);
    await Room.save();
    res.status(200).json(Room);
});

module.exports = router;