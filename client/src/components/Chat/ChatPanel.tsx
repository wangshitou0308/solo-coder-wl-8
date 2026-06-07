import React, { useState, useEffect, useRef } from 'react';
import { ChatMessage } from '../../types';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (content: string) => void;
  onGuess: (word: string) => void;
  isDrawer: boolean;
  isWaiting: boolean;
  isPlaying: boolean;
}

const ChatPanel: React.FC<ChatPanelProps> = ({ messages, onSendMessage, onGuess, isDrawer, isWaiting, isPlaying }) => {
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

    if (isWaiting || isDrawer) {
      onSendMessage(inputValue.trim());
    } else if (isPlaying && !isDrawer) {
      onGuess(inputValue.trim());
    }

    setInputValue('');
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  const getMessageClass = (message: ChatMessage) => {
    if (message.isCorrect) return 'correct-message';
    if (message.isGuess) return 'guess-message';
    return 'chat-message';
  };

  const getPlaceholder = () => {
    if (isWaiting) {
      return '输入消息聊天...';
    }
    if (isDrawer) {
      return '输入消息聊天...';
    }
    return '输入你的猜测...';
  };

  return (
    <div className="chat-panel">
      <div className="chat-header">
        <h3>💬 {isWaiting ? '聊天' : '聊天 / 猜词'}</h3>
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
