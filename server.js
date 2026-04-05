const express = require('express');
const app = express();
const http = require('http');
const server = http.createServer(app);
const { Server } = require('socket.io');
const io = new Server(server, {
  cors: {
    origin: true, // reflects origin
    methods: ["GET", "POST"],
    credentials: true
  },
});

const dotenv = require('dotenv');
dotenv.config();
const connectDB = require('./config/db');
const cookieParser = require('cookie-parser');

connectDB();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const cors = require('cors');
app.use(cors({
  origin: true,
  credentials: true
}));

app.use(express.static('frontend'));

app.use('/register',require('./routes/regerster'));
app.use('/login',require('./routes/login'));
app.use('/rooms', require('./routes/room'));
app.use('/', require('./routes/messages'));


require('./socket/index')(io);

server.listen(process.env.PORT, () => {
    console.log('listening on *:'+process.env.PORT);
});