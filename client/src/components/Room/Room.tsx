import React, { useState, useEffect, useCallback, useRef } from 'react';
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
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [playerName, setPlayerName] = useState<string>('');
  const [showNameInput, setShowNameInput] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const hasJoinedRef = useRef(false);
  const socket = getSocket();

  const joinRoom = useCallback((name: string) => {
    if (!roomId || !name.trim()) return;
    
    setIsJoining(true);
    socket.emit(socketEvents.JOIN_ROOM, { 
      roomId, 
      playerName: name.trim() 
    }, (response: { success: boolean; room?: RoomType; error?: string }) => {
      setIsJoining(false);
      if (response.success && response.room) {
        setRoom(response.room);
        setMessages(response.room.messages);
        setTimeLeft(response.room.gameState.timeLeft);
        setIsLoading(false);
        setError(null);
        setShowNameInput(false);
        hasJoinedRef.current = true;
      } else {
        setError(response.error || '加入房间失败');
        setIsLoading(false);
      }
    });
  }, [roomId, socket]);

  const handleRoomState = useCallback((state: { room: RoomType }) => {
    setRoom(state.room);
    setMessages(state.room.messages);
    setTimeLeft(state.room.gameState.timeLeft);
  }, []);

  const handlePlayerJoined = useCallback((player: Player) => {
    setRoom(prev => {
      if (!prev) return prev;
      return { ...prev, players: [...prev.players, player] };
    });
  }, []);

  const handlePlayerLeft = useCallback((playerId: string) => {
    setRoom(prev => {
      if (!prev) return prev;
      return { ...prev, players: prev.players.filter(p => p.id !== playerId) };
    });
  }, []);

  const handleGameStarted = useCallback(() => {
    setGameResult(null);
    setRoundResult(null);
  }, []);

  const handleRoundStart = useCallback((data: { drawerId: string; word: string | null }) => {
    setCurrentWord(data.word);
    setRoundResult(null);
  }, []);

  const handleRoundEnd = useCallback((data: { word: string; scores: { playerId: string; score: number }[] }) => {
    setRoundResult(data);
    setCurrentWord(null);
  }, []);

  const handleGameEnd = useCallback((data: { winnerId: string; finalScores: { playerId: string; score: number; name: string }[] }) => {
    setGameResult(data);
    setCurrentWord(null);
  }, []);

  const handleTimerUpdate = useCallback((time: number) => {
    setTimeLeft(time);
  }, []);

  const handleChatMessage = useCallback((message: ChatMessage) => {
    setMessages(prev => [...prev, message]);
  }, []);

  const handleSocketError = useCallback((message: string) => {
    alert(message);
  }, []);

  useEffect(() => {
    if (!roomId) return;

    const checkRoom = () => {
      socket.emit(socketEvents.GET_ROOM_STATE, roomId, (roomState: RoomType | null) => {
        if (roomState) {
          const currentPlayer = roomState.players.find(p => p.id === socket.id);
          if (currentPlayer) {
            setRoom(roomState);
            setMessages(roomState.messages);
            setTimeLeft(roomState.gameState.timeLeft);
            setIsLoading(false);
            hasJoinedRef.current = true;
          } else {
            setShowNameInput(true);
            setIsLoading(false);
          }
        } else {
          setError('房间不存在或已过期');
          setIsLoading(false);
        }
      });
    };

    if (socket.connected) {
      checkRoom();
    } else {
      socket.on('connect', checkRoom);
    }

    socket.on(socketEvents.ROOM_STATE, handleRoomState);
    socket.on(socketEvents.PLAYER_JOINED, handlePlayerJoined);
    socket.on(socketEvents.PLAYER_LEFT, handlePlayerLeft);
    socket.on(socketEvents.GAME_STARTED, handleGameStarted);
    socket.on(socketEvents.ROUND_START, handleRoundStart);
    socket.on(socketEvents.ROUND_END, handleRoundEnd);
    socket.on(socketEvents.GAME_END, handleGameEnd);
    socket.on(socketEvents.TIMER_UPDATE, handleTimerUpdate);
    socket.on(socketEvents.CHAT_MESSAGE, handleChatMessage);
    socket.on(socketEvents.ERROR, handleSocketError);

    const timeout = setTimeout(() => {
      if (isLoading) {
        setError('连接超时，请检查网络或返回大厅重试');
        setIsLoading(false);
      }
    }, 10000);

    return () => {
      clearTimeout(timeout);
      socket.off('connect', checkRoom);
      socket.off(socketEvents.ROOM_STATE, handleRoomState);
      socket.off(socketEvents.PLAYER_JOINED, handlePlayerJoined);
      socket.off(socketEvents.PLAYER_LEFT, handlePlayerLeft);
      socket.off(socketEvents.GAME_STARTED, handleGameStarted);
      socket.off(socketEvents.ROUND_START, handleRoundStart);
      socket.off(socketEvents.ROUND_END, handleRoundEnd);
      socket.off(socketEvents.GAME_END, handleGameEnd);
      socket.off(socketEvents.TIMER_UPDATE, handleTimerUpdate);
      socket.off(socketEvents.CHAT_MESSAGE, handleChatMessage);
      socket.off(socketEvents.ERROR, handleSocketError);
    };
  }, [roomId, socket, handleRoomState, handlePlayerJoined, handlePlayerLeft, handleGameStarted, handleRoundStart, handleRoundEnd, handleGameEnd, handleTimerUpdate, handleChatMessage, handleSocketError, isLoading]);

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
    if (hasJoinedRef.current) {
      socket.emit(socketEvents.LEAVE_ROOM, roomId);
    }
    hasJoinedRef.current = false;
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

  const handleNameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (playerName.trim()) {
      joinRoom(playerName.trim());
    }
  };

  if (isLoading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>加载中...</p>
        <button className="btn btn-secondary" onClick={handleLeaveRoom} style={{ marginTop: '20px' }}>
          返回大厅
        </button>
      </div>
    );
  }

  if (error) {
    return (
      <div className="loading-container">
        <div className="error-icon">❌</div>
        <h2>{error}</h2>
        <p>房间可能已过期或不存在</p>
        <button className="btn btn-primary" onClick={handleLeaveRoom} style={{ marginTop: '20px' }}>
          返回大厅
        </button>
      </div>
    );
  }

  if (showNameInput) {
    return (
      <div className="loading-container">
        <h2>🏠 加入房间</h2>
        <p>房间号: {roomId}</p>
        <form onSubmit={handleNameSubmit} style={{ marginTop: '20px', width: '100%', maxWidth: '300px' }}>
          <input
            type="text"
            className="nickname-input"
            placeholder="输入你的昵称..."
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            maxLength={20}
            autoFocus
            style={{ marginBottom: '20px' }}
          />
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
            <button 
              type="submit" 
              className="btn btn-primary" 
              disabled={!playerName.trim() || isJoining}
            >
              {isJoining ? '加入中...' : '加入房间'}
            </button>
            <button 
              type="button" 
              className="btn btn-secondary" 
              onClick={handleLeaveRoom}
              disabled={isJoining}
            >
              返回大厅
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="loading-container">
        <div className="error-icon">❌</div>
        <h2>房间不存在</h2>
        <button className="btn btn-primary" onClick={handleLeaveRoom} style={{ marginTop: '20px' }}>
          返回大厅
        </button>
      </div>
    );
  }

  const currentPlayer = room.players.find(p => p.id === socket.id);
  const isHost = currentPlayer?.id === room.hostId;
  const isDrawer = currentPlayer?.isDrawer || false;
  const isPlaying = room.gameState.status === 'playing';
  const isRoundEnd = room.gameState.status === 'roundEnd';
  const isGameEnd = room.gameState.status === 'gameEnd';
  const isWaiting = room.gameState.status === 'waiting';

  return (
    <div className="room-container">
      <div className="room-header">
        <div className="room-info">
          <h2>🏠 {room.name}</h2>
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
            {isWaiting && (
              <span className="waiting-text">等待游戏开始... ({room.players.length}/{room.minPlayers}人)</span>
            )}
          </div>
        </div>
        <div className="room-actions">
          {isWaiting && isHost && room.players.length >= room.minPlayers && (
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
        isWaiting={isWaiting}
        currentPlayerId={socket.id}
        onSendMessage={handleSendMessage}
        onGuess={handleGuess}
      />
    </div>
  );
};

export default Room;
