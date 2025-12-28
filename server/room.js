const Game = require('./game');

class RoomManager {
  constructor(io) {
    this.io = io;
    this.rooms = new Map(); // roomId -> Room Object
  }

  createRoom(socket, playerName) {
    const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    const room = {
      id: roomId,
      players: [],
      game: null,
      status: 'waiting', // waiting, playing
      ownerId: socket.id
    };
    this.rooms.set(roomId, room);
    this.joinRoom(socket, roomId, playerName);
  }

  joinRoom(socket, roomId, playerName) {
    const room = this.rooms.get(roomId);
    if (!room) {
      socket.emit('error', { message: 'Room not found' });
      return;
    }
    // Allow re-joining if disconnected? For now, simple logic.
    if (room.players.length >= 4) {
      socket.emit('error', { message: 'Room is full' });
      return;
    }
    if (room.status === 'playing') {
      socket.emit('error', { message: 'Game already started' });
      return;
    }

    const player = {
      id: socket.id,
      name: playerName,
      ready: false,
      score: 0
    };
    room.players.push(player);
    socket.join(roomId);
    
    this.emitRoomUpdate(roomId);
  }

  startGame(socket, roomId) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    if (room.ownerId !== socket.id) return; // Only owner can start
    if (room.players.length < 2) {
        socket.emit('error', { message: 'Not enough players (min 2)' });
        return;
    }

    room.status = 'playing';
    room.game = new Game(room.players.map(p => p.id));
    room.game.start();

    // Broadcast initial game state
    this.io.to(roomId).emit('game_start', {
        roomId: roomId,
        state: room.game.getGameState()
    });
    this.emitRoomUpdate(roomId);
  }

  getGameState(socket, roomId) {
    const room = this.rooms.get(roomId);
    if (!room || !room.game) return;
    
    // Check if player is in room
    if (!room.players.find(p => p.id === socket.id)) return;

    socket.emit('game_update', room.game.getGameState());
  }
  
  handleAction(socket, data) {
    const { roomId, action, payload } = data;
    const room = this.rooms.get(roomId);
    if (!room || !room.game) return;

    const success = room.game.handleAction(socket.id, action, payload);
    if (success) {
        this.io.to(roomId).emit('game_update', room.game.getGameState());
        
        // Check if game over
        if (room.game.isGameOver) {
             room.status = 'finished';
             this.io.to(roomId).emit('game_over', { result: room.game.result });
        }
    } else {
        socket.emit('error', { message: 'Invalid action' });
    }
  }

  handleDisconnect(socket) {
    for (const [roomId, room] of this.rooms.entries()) {
      const index = room.players.findIndex(p => p.id === socket.id);
      if (index !== -1) {
        // If game is playing, maybe mark as offline or pause?
        // For simplicity, we just remove from lobby or end game.
        if (room.status === 'waiting') {
            room.players.splice(index, 1);
            if (room.players.length === 0) {
              this.rooms.delete(roomId);
            } else {
                if (room.ownerId === socket.id) {
                    room.ownerId = room.players[0].id; // Pass ownership
                }
                this.emitRoomUpdate(roomId);
            }
        } else {
            // Game in progress handling is complex. For now, just log.
            console.log(`Player ${socket.id} disconnected from active game in room ${roomId}`);
            // Optionally abort game
            this.io.to(roomId).emit('error', { message: 'Player disconnected, game aborted' });
            this.rooms.delete(roomId);
        }
        break;
      }
    }
  }

  emitRoomUpdate(roomId) {
      const room = this.rooms.get(roomId);
      if (room) {
        this.io.to(roomId).emit('room_update', {
            roomId: room.id,
            players: room.players,
            status: room.status,
            ownerId: room.ownerId
        });
      }
  }
}

module.exports = RoomManager;
