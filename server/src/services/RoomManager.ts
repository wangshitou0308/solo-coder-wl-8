import { Room, Player, GameState } from '../types';
import redis from '../config/redis';

const ROOM_PREFIX = 'room:';
const ROOM_EXPIRY = 86400;

class RoomManager {
  private rooms: Map<string, Room> = new Map();

  private generateRoomId(): string {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  }

  private createInitialGameState(): GameState {
    return {
      status: 'waiting',
      currentWord: null,
      currentDrawerId: null,
      round: 0,
      maxRounds: 3,
      timeLeft: 60,
      targetScore: 100,
      winnerId: null,
    };
  }

  createRoom(hostId: string, hostName: string, roomName?: string): Room {
    let roomId: string;
    do {
      roomId = this.generateRoomId();
    } while (this.rooms.has(roomId));

    const host: Player = {
      id: hostId,
      name: hostName,
      score: 0,
      isDrawer: false,
      hasGuessed: false,
    };

    const room: Room = {
      id: roomId,
      name: roomName || `房间 ${roomId}`,
      players: [host],
      maxPlayers: 8,
      minPlayers: 4,
      gameState: this.createInitialGameState(),
      messages: [],
      drawingData: [],
      createdAt: Date.now(),
      hostId,
    };

    this.rooms.set(roomId, room);
    this.saveRoomToRedis(room);

    return room;
  }

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  getAllRooms(): Room[] {
    return Array.from(this.rooms.values());
  }

  async joinRoom(roomId: string, playerId: string, playerName: string): Promise<{ success: boolean; room?: Room; error?: string }> {
    const room = this.rooms.get(roomId);

    if (!room) {
      return { success: false, error: '房间不存在' };
    }

    if (room.players.length >= room.maxPlayers) {
      return { success: false, error: '房间已满' };
    }

    if (room.gameState.status !== 'waiting') {
      return { success: false, error: '游戏已开始，无法加入' };
    }

    if (room.players.some(p => p.id === playerId)) {
      return { success: true, room };
    }

    const player: Player = {
      id: playerId,
      name: playerName,
      score: 0,
      isDrawer: false,
      hasGuessed: false,
    };

    room.players.push(player);
    this.saveRoomToRedis(room);

    return { success: true, room };
  }

  leaveRoom(roomId: string, playerId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room) return false;

    const playerIndex = room.players.findIndex(p => p.id === playerId);
    if (playerIndex === -1) return false;

    room.players.splice(playerIndex, 1);

    if (room.players.length === 0) {
      this.deleteRoom(roomId);
      return true;
    }

    if (room.hostId === playerId) {
      room.hostId = room.players[0].id;
    }

    this.saveRoomToRedis(room);
    return true;
  }

  deleteRoom(roomId: string): boolean {
    redis.del(`${ROOM_PREFIX}${roomId}`);
    return this.rooms.delete(roomId);
  }

  updateRoom(roomId: string, updates: Partial<Room>): Room | undefined {
    const room = this.rooms.get(roomId);
    if (!room) return undefined;

    const updatedRoom = { ...room, ...updates };
    this.rooms.set(roomId, updatedRoom);
    this.saveRoomToRedis(updatedRoom);

    return updatedRoom;
  }

  private async saveRoomToRedis(room: Room): Promise<void> {
    try {
      await redis.set(`${ROOM_PREFIX}${room.id}`, JSON.stringify(room), 'EX', ROOM_EXPIRY);
    } catch (error) {
      console.error('Failed to save room to Redis:', error);
    }
  }

  async loadRoomFromRedis(roomId: string): Promise<Room | undefined> {
    try {
      const data = await redis.get(`${ROOM_PREFIX}${roomId}`);
      if (data) {
        const room = JSON.parse(data) as Room;
        this.rooms.set(roomId, room);
        return room;
      }
    } catch (error) {
      console.error('Failed to load room from Redis:', error);
    }
    return undefined;
  }

  getPlayerRoom(playerId: string): Room | undefined {
    for (const room of this.rooms.values()) {
      if (room.players.some(p => p.id === playerId)) {
        return room;
      }
    }
    return undefined;
  }

  cleanupEmptyRooms(): void {
    for (const [roomId, room] of this.rooms.entries()) {
      if (room.players.length === 0) {
        this.deleteRoom(roomId);
      }
    }
  }
}

export const roomManager = new RoomManager();
export default roomManager;
