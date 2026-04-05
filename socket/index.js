const Message = require('../models/message.model');

const roomUsers = {};

module.exports = (io) => {
  io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    // Join a room
    socket.on('join_room', async (data) => {
      const { roomId, username } = data;

      if (!roomId || !username) return;

      socket.join(roomId);

      if (!roomUsers[roomId]) roomUsers[roomId] = {};
      roomUsers[roomId][socket.id] = username;

      console.log(`User ${username} (${socket.id}) joined room ${roomId}`);

      try {
        // Load last 50 messages from DB
        const previousMessages = await Message.find({ room: roomId })
          .populate('sender', 'username')
          .sort({ createdAt: 1 })
          .limit(50);

        socket.emit('previous_messages', previousMessages);
      } catch (err) {
        console.error('Error fetching previous messages:', err.message);
      }

      // Notify others in the room
      socket.to(roomId).emit('user_joined', {
        userId: socket.id,
        username,
        users: roomUsers[roomId],
      });

      // Send current users to the newly joined user
      socket.emit('room_users', { users: roomUsers[roomId] });
    });

    // Send a message
    socket.on('send_message', async (data, callback) => {
      try {
        const { roomId, senderId, content } = data;

        if (!roomId || !senderId || !content) {
          callback?.({ status: 'error', message: 'Missing required fields' });
          return;
        }

        // Save message to MongoDB
        const newMessage = await Message.create({
          content,
          sender: senderId,
          room: roomId,
        });

        // Populate sender details before emitting
        const populated = await newMessage.populate('sender', 'username');

        const messageData = {
          _id: populated._id,
          content: populated.content,
          sender: populated.sender,
          room: roomId,
          createdAt: populated.createdAt,
        };

        io.to(roomId).emit('receive_message', messageData);
        callback?.({ status: 'ok', message: messageData });
      } catch (err) {
        console.error('Error sending message:', err.message);
        callback?.({ status: 'error', message: err.message });
      }
    });

    //  20. Handle typing event
    socket.on('typing', ({ roomId, username }) => {
      if (!roomId || !username) return;

      // Emit to everyone in the room except the sender
      socket.to(roomId).emit('userTyping', { username });
    });

    // 21. Handle leaveRoom event
    socket.on('leaveRoom', ({ roomId, username }) => {
      if (!roomId || !username) return;

      socket.leave(roomId);

      // Remove user from roomUsers tracking
      if (roomUsers[roomId] && roomUsers[roomId][socket.id]) {
        delete roomUsers[roomId][socket.id];

        // Cleanup empty room
        if (Object.keys(roomUsers[roomId]).length === 0) {
          delete roomUsers[roomId];
        }
      }

      console.log(`User ${username} (${socket.id}) left room ${roomId}`);

      // Notify others in the room
      socket.to(roomId).emit('userLeft', {
        userId: socket.id,
        username,
        users: roomUsers[roomId] || {},
      });
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.id);

      for (const roomId in roomUsers) {
        if (roomUsers[roomId][socket.id]) {
          const username = roomUsers[roomId][socket.id];
          delete roomUsers[roomId][socket.id];

          io.to(roomId).emit('user_left', {
            userId: socket.id,
            username,
            users: roomUsers[roomId],
          });

          // Cleanup empty rooms
          if (Object.keys(roomUsers[roomId]).length === 0) {
            delete roomUsers[roomId];
          }
        }
      }
    });
  });
};