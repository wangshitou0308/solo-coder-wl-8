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
  const [roomNotFound, setRoomNotFound] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showJoinForm, setShowJoinForm] = useState(false);
  const [playerNameInput, setPlayerNameInput] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const loadTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const socket = getSocket();

  useEffect(() => {
    if (!roomId) return;

    const handleRoomState = (state: { room: RoomType }) => {
      setIsLoading(false);
      setRoomNotFound(false);
      setRoom(state.room);
      setMessages(state.room.messages);
      setTimeLeft(state.room.gameState.timeLeft);
      if (loadTimeoutRef.current) {
        clearTimeout(loadTimeoutRef.current);
      }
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
        const updatedPlayers = prev.players.filter(p => p.id !== playerId);
        return { ...prev, players: updatedPlayers };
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

    loadTimeoutRef.current = setTimeout(() => {
      setIsLoading(false);
      setRoomNotFound(true);
    }, 5000);

    socket.emit(socketEvents.GET_ROOM_STATE, roomId, (roomState: RoomType | null) => {
      if (loadTimeoutRef.current) {
        clearTimeout(loadTimeoutRef.current);
      }
      if (roomState) {
        const isPlayerInRoom = roomState.players.some(p => p.id === socket.id);
        if (isPlayerInRoom) {
          setIsLoading(false);
          setRoom(roomState);
          setMessages(roomState.messages);
          setTimeLeft(roomState.gameState.timeLeft);
        } else if (roomState.gameState.status === 'waiting') {
          setIsLoading(false);
          setRoom(roomState);
          setShowJoinForm(true);
          const savedName = sessionStorage.getItem('playerName');
          if (savedName) {
            setPlayerNameInput(savedName);
          }
        } else {
          setIsLoading(false);
          setRoom(roomState);
          setRoomNotFound(true);
        }
      } else {
        setIsLoading(false);
        setRoomNotFound(true);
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
      if (loadTimeoutRef.current) {
        clearTimeout(loadTimeoutRef.current);
      }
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

  const handleJoinRoom = () => {
    if (!roomId || !playerNameInput.trim()) {
      alert('请输入昵称');
      return;
    }
    setIsJoining(true);
    sessionStorage.setItem('playerName', playerNameInput.trim());
    socket.emit(socketEvents.JOIN_ROOM, { 
      roomId, 
      playerName: playerNameInput.trim() 
    }, (response: { success: boolean; room?: RoomType; error?: string }) => {
      setIsJoining(false);
      if (response.success && response.room) {
        setShowJoinForm(false);
        setRoom(response.room);
        setMessages(response.room.messages);
      } else {
        alert(response.error || '加入房间失败');
      }
    });
  };

  const handleLeaveRoom = () => {
    if (!roomId) return;
    socket.emit(socketEvents.LEAVE_ROOM, roomId);
    sessionStorage.removeItem('lastRoomId');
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

  if (isLoading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>加载中...</p>
      </div>
    );
  }

  if (roomNotFound) {
    return (
      <div className="loading-container">
        <div className="error-icon">❌</div>
        <h2>房间不存在</h2>
        <p>该房间可能已解散或链接有误</p>
        <button className="btn btn-primary" onClick={() => navigate('/')}>
          🏠 返回大厅
        </button>
      </div>
    );
  }

  if (showJoinForm && room) {
    return (
      <div className="loading-container">
        <div className="join-room-card">
          <h2>🏠 {room.name}</h2>
          <p className="room-id-display">房间号: {room.id}</p>
          <p className="join-hint">输入昵称加入房间</p>
          <input
            type="text"
            className="nickname-input"
            placeholder="输入你的昵称..."
            value={playerNameInput}
            onChange={(e) => setPlayerNameInput(e.target.value)}
            maxLength={20}
            disabled={isJoining}
          />
          <div className="join-actions">
            <button 
              className="btn btn-primary" 
              onClick={handleJoinRoom}
              disabled={isJoining || !playerNameInput.trim()}
            >
              {isJoining ? '加入中...' : '🚪 加入房间'}
            </button>
            <button className="btn btn-cancel" onClick={() => navigate('/')}>
              返回大厅
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="loading-container">
        <div className="error-icon">❌</div>
        <h2>房间不存在</h2>
        <p>该房间可能已解散或链接有误</p>
        <button className="btn btn-primary" onClick={() => navigate('/')}>
          🏠 返回大厅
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
          <p className="room-id">房间号: {room.id}</p>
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
