import React from 'react';
import { Player } from '../../types';

interface PlayerListProps {
  players: Player[];
  currentPlayerId?: string;
}

const PlayerList: React.FC<PlayerListProps> = ({ players, currentPlayerId }) => {
  const sortedPlayers = [...players].sort((a, b) => b.score - a.score);

  const getRankBadge = (index: number) => {
    switch (index) {
      case 0:
        return '🥇';
      case 1:
        return '🥈';
      case 2:
        return '🥉';
      default:
        return `${index + 1}`;
    }
  };

  const getAvatarColor = (name: string) => {
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  return (
    <div className="player-list">
      <div className="player-list-header">
        <h3>🏆 玩家排行榜</h3>
        <span className="player-count">{players.length} 人在线</span>
      </div>
      <div className="player-list-content">
        {sortedPlayers.map((player, index) => (
          <div
            key={player.id}
            className={`player-item ${player.id === currentPlayerId ? 'current-player' : ''} ${player.isDrawer ? 'drawer' : ''}`}
          >
            <span className="rank-badge">{getRankBadge(index)}</span>
            <div className="avatar-wrapper">
              <div
                className="player-avatar"
                style={{ backgroundColor: getAvatarColor(player.name) }}
              >
                {player.name.charAt(0).toUpperCase()}
              </div>
              {player.isDrawer && <span className="drawer-badge">✏️</span>}
            </div>
            <div className="player-info">
              <span className="player-nickname">
                {player.name}
                {player.id === currentPlayerId && <span className="you-tag"> (我)</span>}
              </span>
              <span className="player-status">
                {player.hasGuessed ? '✅ 已猜对' : '🟢 游戏中'}
              </span>
            </div>
            <span className="player-score">{player.score} 分</span>
          </div>
        ))}
        {players.length === 0 && (
          <div className="empty-state">
            <p>暂无玩家</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default PlayerList;
