const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const RoomManager = require('./room');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const roomManager = new RoomManager(io);

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join_room', ({ roomId, playerName }) => {
    roomManager.joinRoom(socket, roomId, playerName);
  });
  
  socket.on('create_room', ({ playerName }) => {
    roomManager.createRoom(socket, playerName);
  });

  socket.on('start_game', ({ roomId }) => {
    roomManager.startGame(socket, roomId);
  });

  socket.on('action', (data) => {
    roomManager.handleAction(socket, data);
  });

  socket.on('get_game_state', ({ roomId }) => {
    roomManager.getGameState(socket, roomId);
  });

  socket.on('disconnect', () => {
    roomManager.handleDisconnect(socket);
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
