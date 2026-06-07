import { Room, Player, ChatMessage, DrawingData } from '../types';
import { getRandomWord } from '../utils/words';
import roomManager from './RoomManager';

const ROUND_TIME = 60;
const GUESS_SCORE = 10;
const DRAWER_SCORE = 5;
const MAX_ROUNDS = 3;
const TARGET_SCORE = 100;

type TimerCallback = (roomId: string, timeLeft: number) => void;
type RoundEndCallback = (roomId: string, word: string, scores: { playerId: string; score: number }[]) => void;
type GameEndCallback = (roomId: string, winnerId: string, finalScores: { playerId: string; score: number; name: string }[]) => void;
type RoundStartCallback = (roomId: string, drawerId: string, word: string | null) => void;

class GameManager {
  private timers: Map<string, NodeJS.Timeout> = new Map();
  private onTimerUpdate: TimerCallback | null = null;
  private onRoundEnd: RoundEndCallback | null = null;
  private onGameEnd: GameEndCallback | null = null;
  private onRoundStart: RoundStartCallback | null = null;

  setOnTimerUpdate(callback: TimerCallback): void {
    this.onTimerUpdate = callback;
  }

  setOnRoundEnd(callback: RoundEndCallback): void {
    this.onRoundEnd = callback;
  }

  setOnGameEnd(callback: GameEndCallback): void {
    this.onGameEnd = callback;
  }

  setOnRoundStart(callback: RoundStartCallback): void {
    this.onRoundStart = callback;
  }

  startGame(roomId: string): { success: boolean; error?: string } {
    const room = roomManager.getRoom(roomId);
    if (!room) {
      return { success: false, error: '房间不存在' };
    }

    if (room.players.length < room.minPlayers) {
      return { success: false, error: `至少需要 ${room.minPlayers} 名玩家才能开始游戏` };
    }

    room.players.forEach(player => {
      player.score = 0;
      player.isDrawer = false;
      player.hasGuessed = false;
    });

    room.gameState = {
      status: 'playing',
      currentWord: null,
      currentDrawerId: null,
      round: 0,
      maxRounds: MAX_ROUNDS,
      timeLeft: ROUND_TIME,
      targetScore: TARGET_SCORE,
      winnerId: null,
    };

    room.messages = [];
    room.drawingData = [];

    roomManager.updateRoom(roomId, room);

    this.startNextRound(roomId);

    return { success: true };
  }

  startNextRound(roomId: string): void {
    const room = roomManager.getRoom(roomId);
    if (!room) return;

    room.gameState.round += 1;

    if (room.gameState.round > room.gameState.maxRounds) {
      this.endGame(roomId);
      return;
    }

    const playerCount = room.players.length;
    const drawerIndex = (room.gameState.round - 1) % playerCount;
    const drawer = room.players[drawerIndex];

    room.players.forEach(player => {
      player.isDrawer = player.id === drawer.id;
      player.hasGuessed = false;
    });

    const word = getRandomWord();
    room.gameState.currentWord = word.text;
    room.gameState.currentDrawerId = drawer.id;
    room.gameState.timeLeft = ROUND_TIME;
    room.gameState.status = 'playing';
    room.drawingData = [];

    roomManager.updateRoom(roomId, room);

    if (this.onRoundStart) {
      this.onRoundStart(roomId, drawer.id, word.text);
    }

    this.startTimer(roomId);
  }

  private startTimer(roomId: string): void {
    this.clearTimer(roomId);

    const room = roomManager.getRoom(roomId);
    if (!room) return;

    const interval = setInterval(() => {
      const currentRoom = roomManager.getRoom(roomId);
      if (!currentRoom) {
        this.clearTimer(roomId);
        return;
      }

      currentRoom.gameState.timeLeft -= 1;

      if (this.onTimerUpdate) {
        this.onTimerUpdate(roomId, currentRoom.gameState.timeLeft);
      }

      if (currentRoom.gameState.timeLeft <= 0) {
        this.clearTimer(roomId);
        this.endRound(roomId);
      } else {
        roomManager.updateRoom(roomId, currentRoom);
      }
    }, 1000);

    this.timers.set(roomId, interval);
  }

  private clearTimer(roomId: string): void {
    const timer = this.timers.get(roomId);
    if (timer) {
      clearInterval(timer);
      this.timers.delete(roomId);
    }
  }

  endRound(roomId: string): void {
    const room = roomManager.getRoom(roomId);
    if (!room || room.gameState.status !== 'playing') return;

    this.clearTimer(roomId);
    room.gameState.status = 'roundEnd';

    const word = room.gameState.currentWord || '';
    const scores = room.players.map(p => ({ playerId: p.id, score: p.score }));

    if (this.onRoundEnd) {
      this.onRoundEnd(roomId, word, scores);
    }

    const highScorePlayer = room.players.reduce((prev, curr) =>
      prev.score >= curr.score ? prev : curr
    );

    if (highScorePlayer.score >= room.gameState.targetScore) {
      this.endGame(roomId);
      return;
    }

    roomManager.updateRoom(roomId, room);
  }

  private endGame(roomId: string): void {
    const room = roomManager.getRoom(roomId);
    if (!room) return;

    this.clearTimer(roomId);
    room.gameState.status = 'gameEnd';

    const sortedPlayers = [...room.players].sort((a, b) => b.score - a.score);
    const winner = sortedPlayers[0];
    room.gameState.winnerId = winner.id;

    const finalScores = sortedPlayers.map(p => ({
      playerId: p.id,
      score: p.score,
      name: p.name,
    }));

    if (this.onGameEnd) {
      this.onGameEnd(roomId, winner.id, finalScores);
    }

    roomManager.updateRoom(roomId, room);
  }

  handleGuess(roomId: string, playerId: string, guessWord: string): { isCorrect: boolean; isFirstCorrect: boolean } {
    const room = roomManager.getRoom(roomId);
    if (!room || room.gameState.status !== 'playing') {
      return { isCorrect: false, isFirstCorrect: false };
    }

    const player = room.players.find(p => p.id === playerId);
    if (!player || player.isDrawer || player.hasGuessed) {
      return { isCorrect: false, isFirstCorrect: false };
    }

    const correctWord = room.gameState.currentWord;
    if (!correctWord) {
      return { isCorrect: false, isFirstCorrect: false };
    }

    const isCorrect = guessWord.toLowerCase().trim() === correctWord.toLowerCase();

    if (isCorrect) {
      player.hasGuessed = true;

      const otherGuessers = room.players.filter(p => !p.isDrawer && p.hasGuessed && p.id !== playerId);
      const isFirstCorrect = otherGuessers.length === 0;

      player.score += GUESS_SCORE;

      const drawer = room.players.find(p => p.isDrawer);
      if (drawer) {
        drawer.score += DRAWER_SCORE;
      }

      roomManager.updateRoom(roomId, room);

      const allGuessed = room.players.filter(p => !p.isDrawer).every(p => p.hasGuessed);
      if (allGuessed) {
        this.endRound(roomId);
      }

      return { isCorrect: true, isFirstCorrect };
    }

    return { isCorrect: false, isFirstCorrect: false };
  }

  addDrawingData(roomId: string, drawingData: DrawingData): void {
    const room = roomManager.getRoom(roomId);
    if (!room) return;

    room.drawingData.push(drawingData);
    roomManager.updateRoom(roomId, room);
  }

  addChatMessage(roomId: string, message: ChatMessage): void {
    const room = roomManager.getRoom(roomId);
    if (!room) return;

    room.messages.push(message);
    if (room.messages.length > 100) {
      room.messages = room.messages.slice(-100);
    }
    roomManager.updateRoom(roomId, room);
  }

  resetGame(roomId: string): void {
    const room = roomManager.getRoom(roomId);
    if (!room) return;

    this.clearTimer(roomId);

    room.players.forEach(player => {
      player.score = 0;
      player.isDrawer = false;
      player.hasGuessed = false;
    });

    room.gameState = {
      status: 'waiting',
      currentWord: null,
      currentDrawerId: null,
      round: 0,
      maxRounds: MAX_ROUNDS,
      timeLeft: ROUND_TIME,
      targetScore: TARGET_SCORE,
      winnerId: null,
    };

    room.messages = [];
    room.drawingData = [];

    roomManager.updateRoom(roomId, room);
  }

  cleanUpRoom(roomId: string): void {
    this.clearTimer(roomId);
  }
}

export const gameManager = new GameManager();
export default gameManager;
