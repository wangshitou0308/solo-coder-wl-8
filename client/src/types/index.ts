export interface Player {
  id: string;
  name: string;
  score: number;
  isDrawer: boolean;
  hasGuessed: boolean;
}

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Word {
  text: string;
  difficulty: Difficulty;
}

export interface DrawingPoint {
  x: number;
  y: number;
}

export interface DrawingData {
  type: 'start' | 'draw' | 'end' | 'clear';
  points?: DrawingPoint[];
  color?: string;
  lineWidth?: number;
}

export type GameStatus = 'waiting' | 'playing' | 'roundEnd' | 'gameEnd';

export interface GameState {
  status: GameStatus;
  currentWord: string | null;
  currentDrawerId: string | null;
  round: number;
  maxRounds: number;
  timeLeft: number;
  targetScore: number;
  winnerId: string | null;
}

export interface ChatMessage {
  playerId: string;
  playerName: string;
  content: string;
  isGuess: boolean;
  isCorrect: boolean;
  timestamp: number;
}

export interface Room {
  id: string;
  name: string;
  players: Player[];
  maxPlayers: number;
  minPlayers: number;
  gameState: GameState;
  messages: ChatMessage[];
  drawingData: DrawingData[];
  createdAt: number;
  hostId: string;
}

export interface JoinRoomData {
  roomId: string;
  playerName: string;
}

export type ToolType = 'pen' | 'eraser';

export interface DrawLine {
  x: number;
  y: number;
  color: string;
  size: number;
  isEraser: boolean;
}
