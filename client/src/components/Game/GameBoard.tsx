import React from 'react';
import { Player, ChatMessage } from '../../types';
import DrawingCanvas from '../Canvas/DrawingCanvas';
import ChatPanel from '../Chat/ChatPanel';
import PlayerList from '../PlayerList/PlayerList';

interface GameBoardProps {
  roomId: string;
  players: Player[];
  messages: ChatMessage[];
  isDrawer: boolean;
  isPlaying: boolean;
  isWaiting: boolean;
  currentPlayerId?: string;
  onSendMessage: (content: string) => void;
  onGuess: (word: string) => void;
}

const GameBoard: React.FC<GameBoardProps> = ({
  roomId,
  players,
  messages,
  isDrawer,
  isPlaying,
  isWaiting,
  currentPlayerId,
  onSendMessage,
  onGuess,
}) => {
  return (
    <div className="game-board">
      <div className="game-layout">
        <div className="left-panel">
          <PlayerList players={players} currentPlayerId={currentPlayerId} />
        </div>
        <div className="center-panel">
          <DrawingCanvas roomId={roomId} isDrawer={isDrawer} isPlaying={isPlaying} />
        </div>
        <div className="right-panel">
          <ChatPanel
            messages={messages}
            onSendMessage={onSendMessage}
            onGuess={onGuess}
            isDrawer={isDrawer}
            isPlaying={isPlaying}
            isWaiting={isWaiting}
          />
        </div>
      </div>
    </div>
  );
};

export default GameBoard;
