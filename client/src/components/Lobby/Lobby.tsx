import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Room } from '../../types';
import { getSocket, socketEvents } from '../../socket/socket';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001';

interface RoomListItem {
  id: string;
  name: string;
  playerCount: number;
  maxPlayers: number;
  status: string;
}

const Lobby: React.FC = () => {
  const [rooms, setRooms] = useState<RoomListItem[]>([]);
  const [playerName, setPlayerName] = useState(() => {
    return sessionStorage.getItem('playerName') || '';
  });
  const [roomName, setRoomName] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const socket = getSocket();

  const fetchRooms = async () => {
    try {
      const response = await axios.get(`${API_URL}/rooms`);
      setRooms(response.data.rooms || []);
    } catch (error) {
      console.error('Failed to fetch rooms:', error);
    }
  };

  useEffect(() => {
    fetchRooms();
    const interval = setInterval(fetchRooms, 3000);
    return () => clearInterval(interval);
  }, []);

  const generateRoomId = (): string => {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  };

  const handleJoinRoom = (roomId: string) => {
    if (!playerName.trim()) {
      alert('请先输入昵称');
      return;
    }
    sessionStorage.setItem('playerName', playerName.trim());
    setIsLoading(true);
    socket.emit(socketEvents.JOIN_ROOM, { roomId, playerName: playerName.trim() }, (response: { success: boolean; room?: Room; error?: string }) => {
      setIsLoading(false);
      if (response.success && response.room) {
        sessionStorage.setItem('lastRoomId', roomId);
        navigate(`/room/${roomId}`);
      } else {
        alert(response.error || '加入房间失败');
      }
    });
  };

  const handleCreateRoom = () => {
    if (!playerName.trim()) {
      alert('请先输入昵称');
      return;
    }
    if (!roomName.trim()) {
      alert('请输入房间名称');
      return;
    }
    sessionStorage.setItem('playerName', playerName.trim());
    const roomId = generateRoomId();
    setIsLoading(true);
    socket.emit(socketEvents.JOIN_ROOM, { 
      roomId, 
      playerName: playerName.trim(),
      roomName: roomName.trim()
    }, (response: { success: boolean; room?: Room; error?: string }) => {
      setIsLoading(false);
      if (response.success && response.room) {
        sessionStorage.setItem('lastRoomId', roomId);
        navigate(`/room/${roomId}`);
      } else {
        alert(response.error || '创建房间失败');
      }
    });
    setShowCreateModal(false);
    setRoomName('');
  };

  const handleJoinRandom = () => {
    if (!playerName.trim()) {
      alert('请先输入昵称');
      return;
    }
    const availableRooms = rooms.filter(r => r.playerCount < r.maxPlayers && r.status === 'waiting');
    if (availableRooms.length === 0) {
      alert('没有可用的房间，请创建一个新房间');
      return;
    }
    const randomRoom = availableRooms[Math.floor(Math.random() * availableRooms.length)];
    handleJoinRoom(randomRoom.id);
  };

  return (
    <div className="lobby-container">
      <div className="lobby-header">
        <h1>🎨 你画我猜</h1>
        <p className="subtitle">多人联机在线游戏</p>
      </div>

      <div className="lobby-content">
        <div className="nickname-section">
          <input
            type="text"
            className="nickname-input"
            placeholder="输入你的昵称..."
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            maxLength={20}
            disabled={isLoading}
          />
        </div>

        <div className="action-buttons">
          <button 
            className="btn btn-primary" 
            onClick={() => setShowCreateModal(true)}
            disabled={isLoading}
          >
            ➕ 创建房间
          </button>
          <button 
            className="btn btn-secondary" 
            onClick={handleJoinRandom}
            disabled={isLoading}
          >
            🎲 随机加入
          </button>
        </div>

        <div className="rooms-section">
          <h2>🏠 房间列表</h2>
          <div className="rooms-grid">
            {rooms.map((room) => (
              <div key={room.id} className="room-card">
                <div className="room-card-header">
                  <h3>{room.name}</h3>
                  <span className={`room-status ${room.status}`}>
                    {room.status === 'playing' ? '游戏中' : '等待中'}
                  </span>
                </div>
                <div className="room-card-body">
                  <div className="room-info">
                    <span>👥 {room.playerCount}/{room.maxPlayers}</span>
                    <span>🏷️ {room.id}</span>
                  </div>
                  <button
                    className="btn btn-join"
                    onClick={() => handleJoinRoom(room.id)}
                    disabled={room.playerCount >= room.maxPlayers || room.status !== 'waiting' || isLoading}
                  >
                    {room.playerCount >= room.maxPlayers ? '已满' : room.status !== 'waiting' ? '游戏中' : '加入'}
                  </button>
                </div>
              </div>
            ))}
            {rooms.length === 0 && (
              <div className="empty-rooms">
                <p>暂无房间，快来创建第一个吧！</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>创建新房间</h2>
            <input
              type="text"
              className="room-name-input"
              placeholder="输入房间名称..."
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              maxLength={30}
              disabled={isLoading}
            />
            <div className="modal-actions">
              <button 
                className="btn btn-cancel" 
                onClick={() => setShowCreateModal(false)}
                disabled={isLoading}
              >
                取消
              </button>
              <button 
                className="btn btn-confirm" 
                onClick={handleCreateRoom}
                disabled={isLoading}
              >
                创建
              </button>
            </div>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="loading-overlay">
          <div className="loading-spinner"></div>
          <p>加载中...</p>
        </div>
      )}
    </div>
  );
};

export default Lobby;
