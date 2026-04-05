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

module.exports = router;
