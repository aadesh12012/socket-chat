const express = require('express');
const app = express();
const dotenv = require('dotenv');
dotenv.config();
const connectDB = require('./config/db');
const cookieParser = require('cookie-parser');
const cors = require('cors');

connectDB();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(cors({
  origin: true,
  credentials: true
}));

app.use(express.static('frontend'));

app.use('/register', require('./routes/regerster'));
app.use('/login', require('./routes/login'));
app.use('/rooms', require('./routes/room'));
app.use('/', require('./routes/messages'));

// For local development
if (process.env.NODE_ENV !== 'production') {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log('listening on *:' + PORT);
  });
}

module.exports = app;