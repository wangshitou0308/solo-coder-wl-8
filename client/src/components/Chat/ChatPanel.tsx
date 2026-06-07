import React, { useState, useEffect, useRef } from 'react';
import { ChatMessage } from '../../types';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (content: string) => void;
  onGuess: (word: string) => void;
  isDrawer: boolean;
  isPlaying: boolean;
  isWaiting: boolean;
}

const ChatPanel: React.FC<ChatPanelProps> = ({ messages, onSendMessage, onGuess, isDrawer, isPlaying, isWaiting }) => {
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    if (isPlaying && !isDrawer) {
      onGuess(inputValue.trim());
    } else {
      onSendMessage(inputValue.trim());
    }

    setInputValue('');
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  const getMessageClass = (message: ChatMessage) => {
    if (message.isCorrect) return 'correct-message';
    if (message.isGuess && isPlaying) return 'guess-message';
    return 'chat-message';
  };

  const getPlaceholder = () => {
    if (isWaiting) return '输入消息...';
    if (isPlaying && isDrawer) return '输入消息...';
    if (isPlaying && !isDrawer) return '输入你的猜测...';
    return '输入消息...';
  };

  return (
    <div className="chat-panel">
      <div className="chat-header">
        <h3>💬 聊天{isPlaying && !isDrawer ? ' / 猜词' : ''}</h3>
        {isWaiting && (
          <span className="chat-hint">游戏未开始，可自由聊天</span>
        )}
      </div>
      <div className="chat-messages">
        {messages.map((msg, index) => (
          <div key={`${msg.timestamp}-${index}`} className={`message-item ${getMessageClass(msg)}`}>
            {msg.isCorrect ? (
              <span className="message-content">
                🎉 <strong>{msg.playerName}</strong> 猜对了！答案是: {msg.content}
              </span>
            ) : (
              <>
                <span className="message-time">{formatTime(msg.timestamp)}</span>
                <span className="message-sender">{msg.playerName}:</span>
                <span className="message-content">{msg.content}</span>
              </>
            )}
          </div>
        ))}
        {messages.length === 0 && (
          <div className="empty-messages">
            <p>暂无消息，快来说点什么吧！</p>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      <form className="chat-input-form" onSubmit={handleSubmit}>
        <input
          type="text"
          className="chat-input"
          placeholder={getPlaceholder()}
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          maxLength={100}
        />
        <button type="submit" className="send-btn">
          发送
        </button>
      </form>
    </div>
  );
};

export default ChatPanel;
