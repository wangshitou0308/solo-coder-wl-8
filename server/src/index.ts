import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { ClientToServerEvents, ServerToClientEvents, ChatMessage } from './types';
import roomManager from './services/RoomManager';
import gameManager from './services/GameManager';
import './config/redis';

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

app.get('/rooms', (_req, res) => {
  const rooms = roomManager.getAllRooms();
  res.json({
    count: rooms.length,
    rooms: rooms.map(r => ({
      id: r.id,
      name: r.name,
      playerCount: r.players.length,
      maxPlayers: r.maxPlayers,
      status: r.gameState.status,
    })),
  });
});

gameManager.setOnTimerUpdate((roomId, timeLeft) => {
  io.to(roomId).emit('timerUpdate', timeLeft);
});

gameManager.setOnRoundStart((roomId, drawerId, word) => {
  const room = roomManager.getRoom(roomId);
  if (!room) return;

  room.players.forEach(player => {
    const playerWord = player.id === drawerId ? word : null;
    io.to(player.id).emit('roundStart', { drawerId, word: playerWord });
  });
});

gameManager.setOnRoundEnd((roomId, word, scores) => {
  io.to(roomId).emit('roundEnd', { word, scores });
});

gameManager.setOnGameEnd((roomId, winnerId, finalScores) => {
  io.to(roomId).emit('gameEnd', { winnerId, finalScores });
});

io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  socket.on('joinRoom', async (data, callback) => {
    try {
      const { roomId, playerName, roomName } = data;
      const playerId = socket.id;

      let room = roomManager.getRoom(roomId);
      if (!room) {
        room = roomManager.createRoom(playerId, playerName, roomName);
        socket.join(roomId);
        callback({ success: true, room });
        return;
      }

      const result = await roomManager.joinRoom(roomId, playerId, playerName);

      if (!result.success || !result.room) {
        callback({ success: false, error: result.error });
        return;
      }

      socket.join(roomId);

      const updatedRoom = roomManager.getRoom(roomId)!;
      const newPlayer = updatedRoom.players.find(p => p.id === playerId);

      if (newPlayer) {
        socket.to(roomId).emit('playerJoined', newPlayer);
      }

      callback({ success: true, room: updatedRoom });
    } catch (error) {
      console.error('Error joining room:', error);
      callback({ success: false, error: '加入房间失败' });
    }
  });

  socket.on('leaveRoom', (roomId) => {
    try {
      const playerId = socket.id;
      const room = roomManager.getRoom(roomId);

      if (!room) return;

      const leavingPlayer = room.players.find(p => p.id === playerId);

      roomManager.leaveRoom(roomId, playerId);
      socket.leave(roomId);
      gameManager.cleanUpRoom(roomId);

      if (leavingPlayer) {
        socket.to(roomId).emit('playerLeft', playerId);
      }

      const updatedRoom = roomManager.getRoom(roomId);
      if (updatedRoom && updatedRoom.players.length > 0) {
        io.to(roomId).emit('roomState', { room: updatedRoom });
      }
    } catch (error) {
      console.error('Error leaving room:', error);
    }
  });

  socket.on('startGame', (roomId) => {
    try {
      const room = roomManager.getRoom(roomId);
      if (!room) {
        socket.emit('error', '房间不存在');
        return;
      }

      if (room.hostId !== socket.id) {
        socket.emit('error', '只有房主可以开始游戏');
        return;
      }

      const result = gameManager.startGame(roomId);

      if (!result.success) {
        socket.emit('error', result.error || '开始游戏失败');
        return;
      }

      io.to(roomId).emit('gameStarted');

      const updatedRoom = roomManager.getRoom(roomId);
      if (updatedRoom) {
        io.to(roomId).emit('roomState', { room: updatedRoom });
      }
    } catch (error) {
      console.error('Error starting game:', error);
      socket.emit('error', '开始游戏失败');
    }
  });

  socket.on('drawing', (data) => {
    try {
      const { roomId, drawingData } = data;
      const room = roomManager.getRoom(roomId);

      if (!room) return;

      const player = room.players.find(p => p.id === socket.id);
      if (!player || !player.isDrawer) return;

      gameManager.addDrawingData(roomId, drawingData);

      socket.to(roomId).emit('drawing', drawingData);
    } catch (error) {
      console.error('Error handling drawing:', error);
    }
  });

  socket.on('chatMessage', (data) => {
    try {
      const { roomId, content } = data;
      const room = roomManager.getRoom(roomId);

      if (!room) return;

      const player = room.players.find(p => p.id === socket.id);
      if (!player) return;

      const message: ChatMessage = {
        playerId: socket.id,
        playerName: player.name,
        content,
        isGuess: false,
        isCorrect: false,
        timestamp: Date.now(),
      };

      gameManager.addChatMessage(roomId, message);
      io.to(roomId).emit('chatMessage', message);
    } catch (error) {
      console.error('Error handling chat message:', error);
    }
  });

  socket.on('guess', (data) => {
    try {
      const { roomId, word } = data;
      const room = roomManager.getRoom(roomId);

      if (!room) return;

      const player = room.players.find(p => p.id === socket.id);
      if (!player) return;

      const result = gameManager.handleGuess(roomId, socket.id, word);

      const message: ChatMessage = {
        playerId: socket.id,
        playerName: player.name,
        content: word,
        isGuess: true,
        isCorrect: result.isCorrect,
        timestamp: Date.now(),
      };

      gameManager.addChatMessage(roomId, message);

      if (result.isCorrect) {
        io.to(roomId).emit('chatMessage', message);
      } else {
        socket.emit('chatMessage', message);
        socket.to(roomId).emit('chatMessage', {
          ...message,
          isGuess: false,
          content: `${player.name}: ${word}`,
        });
      }

      const updatedRoom = roomManager.getRoom(roomId);
      if (updatedRoom) {
        io.to(roomId).emit('roomState', { room: updatedRoom });
      }
    } catch (error) {
      console.error('Error handling guess:', error);
    }
  });

  socket.on('nextRound', (roomId) => {
    try {
      const room = roomManager.getRoom(roomId);
      if (!room) {
        socket.emit('error', '房间不存在');
        return;
      }

      if (room.hostId !== socket.id) {
        socket.emit('error', '只有房主可以开始下一回合');
        return;
      }

      if (room.gameState.status !== 'roundEnd') {
        socket.emit('error', '当前回合尚未结束');
        return;
      }

      gameManager.startNextRound(roomId);

      const updatedRoom = roomManager.getRoom(roomId);
      if (updatedRoom) {
        io.to(roomId).emit('roomState', { room: updatedRoom });
      }
    } catch (error) {
      console.error('Error starting next round:', error);
      socket.emit('error', '开始下一回合失败');
    }
  });

  socket.on('getRoomState', (roomId, callback) => {
    try {
      const room = roomManager.getRoom(roomId);
      callback(room || null);
    } catch (error) {
      console.error('Error getting room state:', error);
      callback(null);
    }
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);

    const room = roomManager.getPlayerRoom(socket.id);
    if (room) {
      const roomId = room.id;
      roomManager.leaveRoom(roomId, socket.id);
      gameManager.cleanUpRoom(roomId);

      socket.to(roomId).emit('playerLeft', socket.id);

      const updatedRoom = roomManager.getRoom(roomId);
      if (updatedRoom && updatedRoom.players.length > 0) {
        io.to(roomId).emit('roomState', { room: updatedRoom });
      }
    }
  });
});

const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Rooms API: http://localhost:${PORT}/rooms`);
});

export default app;
