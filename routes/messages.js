const express = require('express');
const message = require('../models/message.model');
const logincheck = require('../middleware/auth');
const router = express.Router();

router.get("/api/messages/:roomId",logincheck, async (req, res) => {
  try {
    const { roomId } = req.params;

    const messages = await message.find({ room: roomId })
      .populate("sender", "username") 
      .sort({ createdAt: 1 });

    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

router.post("/api/messages", logincheck, async (req, res) => {
  try {
    const { roomId, content } = req.body;
    const senderId = req.user.id; // from logincheck

    if (!roomId || !senderId || !content) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const newMessage = await message.create({
      content,
      sender: senderId,
      room: roomId,
    });

    const populated = await newMessage.populate('sender', 'username');

    res.status(201).json(populated);
  } catch (error) {
    console.error('Error sending message:', error.message);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
