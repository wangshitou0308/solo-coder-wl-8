import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Room as RoomType, Player, ChatMessage } from '../../types';
import { getSocket, socketEvents } from '../../socket/socket';
import GameBoard from '../Game/GameBoard';

const Room: React.FC = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const [room, setRoom] = useState<RoomType | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentWord, setCurrentWord] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [gameResult, setGameResult] = useState<{ winnerId: string; finalScores: { playerId: string; score: number; name: string }[] } | null>(null);
  const [roundResult, setRoundResult] = useState<{ word: string; scores: { playerId: string; score: number }[] } | null>(null);
  const socket = getSocket();

  useEffect(() => {
    if (!roomId) return;

    const handleRoomState = (state: { room: RoomType }) => {
      setRoom(state.room);
      setMessages(state.room.messages);
      setTimeLeft(state.room.gameState.timeLeft);
    };

    const handlePlayerJoined = (player: Player) => {
      setRoom(prev => {
        if (!prev) return prev;
        return { ...prev, players: [...prev.players, player] };
      });
    };

    const handlePlayerLeft = (playerId: string) => {
      setRoom(prev => {
        if (!prev) return prev;
        return { ...prev, players: prev.players.filter(p => p.id !== playerId) };
      });
    };

    const handleGameStarted = () => {
      setGameResult(null);
      setRoundResult(null);
    };

    const handleRoundStart = (data: { drawerId: string; word: string | null }) => {
      setCurrentWord(data.word);
      setRoundResult(null);
    };

    const handleRoundEnd = (data: { word: string; scores: { playerId: string; score: number }[] }) => {
      setRoundResult(data);
      setCurrentWord(null);
    };

    const handleGameEnd = (data: { winnerId: string; finalScores: { playerId: string; score: number; name: string }[] }) => {
      setGameResult(data);
      setCurrentWord(null);
    };

    const handleTimerUpdate = (time: number) => {
      setTimeLeft(time);
    };

    const handleChatMessage = (message: ChatMessage) => {
      setMessages(prev => [...prev, message]);
    };

    const handleError = (message: string) => {
      alert(message);
    };

    socket.emit(socketEvents.GET_ROOM_STATE, roomId, (roomState: RoomType | null) => {
      if (roomState) {
        setRoom(roomState);
        setMessages(roomState.messages);
        setTimeLeft(roomState.gameState.timeLeft);
      }
    });

    socket.on(socketEvents.ROOM_STATE, handleRoomState);
    socket.on(socketEvents.PLAYER_JOINED, handlePlayerJoined);
    socket.on(socketEvents.PLAYER_LEFT, handlePlayerLeft);
    socket.on(socketEvents.GAME_STARTED, handleGameStarted);
    socket.on(socketEvents.ROUND_START, handleRoundStart);
    socket.on(socketEvents.ROUND_END, handleRoundEnd);
    socket.on(socketEvents.GAME_END, handleGameEnd);
    socket.on(socketEvents.TIMER_UPDATE, handleTimerUpdate);
    socket.on(socketEvents.CHAT_MESSAGE, handleChatMessage);
    socket.on(socketEvents.ERROR, handleError);

    return () => {
      socket.off(socketEvents.ROOM_STATE, handleRoomState);
      socket.off(socketEvents.PLAYER_JOINED, handlePlayerJoined);
      socket.off(socketEvents.PLAYER_LEFT, handlePlayerLeft);
      socket.off(socketEvents.GAME_STARTED, handleGameStarted);
      socket.off(socketEvents.ROUND_START, handleRoundStart);
      socket.off(socketEvents.ROUND_END, handleRoundEnd);
      socket.off(socketEvents.GAME_END, handleGameEnd);
      socket.off(socketEvents.TIMER_UPDATE, handleTimerUpdate);
      socket.off(socketEvents.CHAT_MESSAGE, handleChatMessage);
      socket.off(socketEvents.ERROR, handleError);
    };
  }, [roomId, socket]);

  const handleStartGame = () => {
    if (!roomId) return;
    socket.emit(socketEvents.START_GAME, roomId);
  };

  const handleNextRound = () => {
    if (!roomId) return;
    setRoundResult(null);
    socket.emit(socketEvents.NEXT_ROUND, roomId);
  };

  const handleLeaveRoom = () => {
    if (!roomId) return;
    socket.emit(socketEvents.LEAVE_ROOM, roomId);
    navigate('/');
  };

  const handleSendMessage = useCallback((content: string) => {
    if (!roomId || !content.trim()) return;
    socket.emit(socketEvents.CHAT_MESSAGE, { roomId, content: content.trim() });
  }, [roomId, socket]);

  const handleGuess = useCallback((word: string) => {
    if (!roomId || !word.trim()) return;
    socket.emit(socketEvents.GUESS, { roomId, word: word.trim() });
  }, [roomId, socket]);

  if (!room) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>加载中...</p>
      </div>
    );
  }

  const currentPlayer = room.players.find(p => p.id === socket.id);
  const isHost = currentPlayer?.id === room.hostId;
  const isDrawer = currentPlayer?.isDrawer || false;
  const isPlaying = room.gameState.status === 'playing';
  const isRoundEnd = room.gameState.status === 'roundEnd';
  const isGameEnd = room.gameState.status === 'gameEnd';

  return (
    <div className="room-container">
      <div className="room-header">
        <div className="room-info">
          <h2>🏠 {room.id}</h2>
          <div className="game-status">
            {isPlaying && (
              <>
                <span className="round-info">🎯 第 {room.gameState.round}/{room.gameState.maxRounds} 轮</span>
                <span className={`timer ${timeLeft <= 10 ? 'warning' : ''}`}>
                  ⏱️ {timeLeft}s
                </span>
                {currentWord && isDrawer && (
                  <span className="current-word">📝 题目: {currentWord}</span>
                )}
                {!isDrawer && (
                  <span className="current-word-hidden">📝 题目: ???</span>
                )}
              </>
            )}
            {isRoundEnd && (
              <span className="round-end-text">⏸️ 回合结束</span>
            )}
            {isGameEnd && (
              <span className="game-end-text">🏆 游戏结束</span>
            )}
            {!isPlaying && !isRoundEnd && !isGameEnd && (
              <span className="waiting-text">等待游戏开始...</span>
            )}
          </div>
        </div>
        <div className="room-actions">
          {!isPlaying && !isRoundEnd && !isGameEnd && isHost && room.players.length >= room.minPlayers && (
            <button className="btn btn-start" onClick={handleStartGame}>
              🎮 开始游戏
            </button>
          )}
          {isRoundEnd && isHost && (
            <button className="btn btn-start" onClick={handleNextRound}>
              ➡️ 下一回合
            </button>
          )}
          <button className="btn btn-leave" onClick={handleLeaveRoom}>
            🚪 离开房间
          </button>
        </div>
      </div>

      {roundResult && (
        <div className="result-overlay">
          <div className="result-card">
            <h3>回合结束</h3>
            <p>正确答案: <strong>{roundResult.word}</strong></p>
            <button className="btn btn-confirm" onClick={() => setRoundResult(null)}>
              知道了
            </button>
          </div>
        </div>
      )}

      {gameResult && (
        <div className="result-overlay">
          <div className="result-card">
            <h3>🏆 游戏结束</h3>
            <p>恭喜 <strong>{gameResult.finalScores[0]?.name}</strong> 获胜！</p>
            <div className="final-scores">
              {gameResult.finalScores.map((score, index) => (
                <div key={score.playerId} className="score-item">
                  <span>{index + 1}. {score.name}</span>
                  <span>{score.score} 分</span>
                </div>
              ))}
            </div>
            <button className="btn btn-confirm" onClick={handleLeaveRoom}>
              返回大厅
            </button>
          </div>
        </div>
      )}

      <GameBoard
        roomId={roomId!}
        players={room.players}
        messages={messages}
        isDrawer={isDrawer}
        isPlaying={isPlaying}
        currentPlayerId={socket.id}
        onSendMessage={handleSendMessage}
        onGuess={handleGuess}
      />
    </div>
  );
};

export default Room;
