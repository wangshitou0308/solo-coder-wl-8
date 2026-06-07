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
  roomName?: string;
}

export interface RoomState {
  room: Room;
}

export interface ServerToClientEvents {
  roomState: (state: RoomState) => void;
  playerJoined: (player: Player) => void;
  playerLeft: (playerId: string) => void;
  gameStarted: () => void;
  drawing: (data: DrawingData) => void;
  chatMessage: (message: ChatMessage) => void;
  roundStart: (data: { drawerId: string; word: string | null }) => void;
  roundEnd: (data: { word: string; scores: { playerId: string; score: number }[] }) => void;
  gameEnd: (data: { winnerId: string; finalScores: { playerId: string; score: number; name: string }[] }) => void;
  timerUpdate: (timeLeft: number) => void;
  error: (message: string) => void;
}

export interface ClientToServerEvents {
  joinRoom: (data: JoinRoomData, callback: (response: { success: boolean; room?: Room; error?: string }) => void) => void;
  leaveRoom: (roomId: string) => void;
  startGame: (roomId: string) => void;
  drawing: (data: { roomId: string; drawingData: DrawingData }) => void;
  chatMessage: (data: { roomId: string; content: string }) => void;
  guess: (data: { roomId: string; word: string }) => void;
  nextRound: (roomId: string) => void;
  getRoomState: (roomId: string, callback: (room: Room | null) => void) => void;
}
