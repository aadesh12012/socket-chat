const express = require('express');
const bcrypt = require('bcryptjs');
const Room = require('../models/room.model');
const Message = require('../models/message.model');
const logincheck = require('../middleware/auth');
const router = express.Router();

// ── GET /rooms/rooms — list all rooms (for sidebar) ──
router.get('/rooms', logincheck, async (req, res) => {
    try {
        const rooms = await Room.find().populate('createdBy', 'username _id');
        // Map to include hasPassword flag without exposing the hash
        const safeRooms = rooms.map(r => {
            const obj = r.toObject();
            obj.hasPassword = !!obj.password;
            delete obj.password;
            return obj;
        });
        res.status(200).json(safeRooms);
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// ── POST /rooms/rooms — create a room ──
//    Body: { name, password? }
router.post('/rooms', logincheck, async (req, res) => {
    try {
        const { name, password } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({ message: 'Room name is required' });
        }

        const existingRoom = await Room.findOne({ name: name.trim() });
        if (existingRoom) {
            return res.status(400).json({ message: 'A room with that name already exists' });
        }

        let hashedPassword = null;
        if (password && password.trim()) {
            hashedPassword = await bcrypt.hash(password.trim(), 10);
        }

        const room = await Room.create({
            name: name.trim(),
            password: hashedPassword,
            createdBy: req.user.id,
            members: [req.user.id],
        });

        // Populate createdBy before returning
        await room.populate('createdBy', 'username _id');

        // Return room without the raw hash
        const roomObj = room.toObject();
        delete roomObj.password;
        roomObj.hasPassword = hashedPassword !== null;

        res.status(201).json(roomObj);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ── POST /rooms/rooms/:id/join — join a room by ID ──
//    Body: { password? }
router.post('/rooms/:id/join', logincheck, async (req, res) => {
    try {
        const { id } = req.params;
        const { password } = req.body;

        const room = await Room.findById(id).populate('createdBy', 'username _id');
        if (!room) {
            return res.status(404).json({ message: 'Room not found. Check the ID and try again.' });
        }

        // Password check
        if (room.password) {
            if (!password) {
                return res.status(401).json({ message: 'This room is password protected. Please enter the password.' });
            }
            const match = await bcrypt.compare(password, room.password);
            if (!match) {
                return res.status(401).json({ message: 'Incorrect password. Access denied.' });
            }
        }

        // Add member if not already in
        const alreadyMember = room.members.some(
            (m) => m.toString() === req.user.id.toString()
        );
        if (!alreadyMember) {
            room.members.push(req.user.id);
            await room.save();
        }

        const roomObj = room.toObject();
        delete roomObj.password;
        roomObj.hasPassword = room.password !== null;

        res.status(200).json(roomObj);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ── DELETE /rooms/rooms/:id — delete a room (creator only) ──
router.delete('/rooms/:id', logincheck, async (req, res) => {
    try {
        const { id } = req.params;
        const room = await Room.findById(id);

        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }

        if (room.createdBy.toString() !== req.user.id.toString()) {
            return res.status(403).json({ message: 'Only the room creator can delete this room.' });
        }

        // Delete all messages in the room first
        await Message.deleteMany({ room: id });
        await Room.findByIdAndDelete(id);

        res.status(200).json({ message: 'Room deleted successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;