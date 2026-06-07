import React, { useRef, useEffect, useState, useCallback } from 'react';
import { DrawingData, DrawingPoint, ToolType } from '../../types';
import { getSocket, socketEvents } from '../../socket/socket';

interface DrawingCanvasProps {
  roomId: string;
  isDrawer: boolean;
  isPlaying: boolean;
}

const DEFAULT_COLOR = '#ffffff';
const DEFAULT_SIZE = 3;
const ERASER_SIZE = 20;
const CANVAS_BG = '#1a1a2e';

const COLORS = [
  '#ffffff', '#ff0000', '#00ff00', '#0000ff',
  '#ffff00', '#ff00ff', '#00ffff', '#ff8800',
  '#8800ff', '#0088ff', '#888888', '#000000'
];

const DrawingCanvas: React.FC<DrawingCanvasProps> = ({ roomId, isDrawer, isPlaying }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<ToolType>('pen');
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [isDrawing, setIsDrawing] = useState(false);
  const lastPos = useRef<{ x: number; y: number } | null>(null);
  const socket = getSocket();

  const getCanvasContext = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return canvas.getContext('2d');
  }, []);

  const getCoordinates = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    if ('touches' in e) {
      const touch = e.touches[0];
      return {
        x: (touch.clientX - rect.left) * scaleX,
        y: (touch.clientY - rect.top) * scaleY
      };
    } else {
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    }
  }, []);

  const drawLine = useCallback((from: { x: number; y: number }, to: { x: number; y: number }, drawColor: string, drawSize: number, isEraser: boolean) => {
    const ctx = getCanvasContext();
    if (!ctx) return;

    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.strokeStyle = isEraser ? CANVAS_BG : drawColor;
    ctx.lineWidth = isEraser ? ERASER_SIZE : drawSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }, [getCanvasContext]);

  const clearCanvas = useCallback(() => {
    const ctx = getCanvasContext();
    const canvas = canvasRef.current;
    if (ctx && canvas) {
      ctx.fillStyle = CANVAS_BG;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }, [getCanvasContext]);

  const startDrawing = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawer || !isPlaying) return;
    e.preventDefault();
    const coords = getCoordinates(e);
    if (coords) {
      setIsDrawing(true);
      lastPos.current = coords;

      const drawingData: DrawingData = {
        type: 'start',
        points: [{ x: coords.x, y: coords.y }],
        color: tool === 'eraser' ? CANVAS_BG : color,
        lineWidth: tool === 'eraser' ? ERASER_SIZE : size,
      };
      socket.emit(socketEvents.DRAWING, { roomId, drawingData });
    }
  }, [isDrawer, isPlaying, getCoordinates, color, size, tool, roomId, socket]);

  const draw = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawer || !isDrawing || !isPlaying) return;
    e.preventDefault();
    const coords = getCoordinates(e);
    if (coords && lastPos.current) {
      drawLine(lastPos.current, coords, color, size, tool === 'eraser');

      const drawingData: DrawingData = {
        type: 'draw',
        points: [{ x: coords.x, y: coords.y }],
        color: tool === 'eraser' ? CANVAS_BG : color,
        lineWidth: tool === 'eraser' ? ERASER_SIZE : size,
      };
      socket.emit(socketEvents.DRAWING, { roomId, drawingData });

      lastPos.current = coords;
    }
  }, [isDrawer, isDrawing, isPlaying, getCoordinates, color, size, tool, drawLine, roomId, socket]);

  const stopDrawing = useCallback(() => {
    if (isDrawing) {
      setIsDrawing(false);
      lastPos.current = null;

      const drawingData: DrawingData = {
        type: 'end',
      };
      socket.emit(socketEvents.DRAWING, { roomId, drawingData });
    }
  }, [isDrawing, roomId, socket]);

  const handleClear = useCallback(() => {
    if (!isDrawer || !isPlaying) return;
    clearCanvas();

    const drawingData: DrawingData = {
      type: 'clear',
    };
    socket.emit(socketEvents.DRAWING, { roomId, drawingData });
  }, [isDrawer, isPlaying, clearCanvas, roomId, socket]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = CANVAS_BG;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const handleRemoteDrawing = (data: DrawingData) => {
      const ctx = getCanvasContext();
      if (!ctx) return;

      switch (data.type) {
        case 'start':
          if (data.points && data.points.length > 0) {
            lastPos.current = { x: data.points[0].x, y: data.points[0].y };
          }
          break;
        case 'draw':
          if (data.points && data.points.length > 0 && lastPos.current) {
            drawLine(
              lastPos.current,
              { x: data.points[0].x, y: data.points[0].y },
              data.color || DEFAULT_COLOR,
              data.lineWidth || DEFAULT_SIZE,
              data.color === CANVAS_BG
            );
            lastPos.current = { x: data.points[0].x, y: data.points[0].y };
          }
          break;
        case 'end':
          lastPos.current = null;
          break;
        case 'clear':
          clearCanvas();
          break;
      }
    };

    socket.on(socketEvents.DRAWING, handleRemoteDrawing);

    return () => {
      socket.off(socketEvents.DRAWING, handleRemoteDrawing);
    };
  }, [socket, getCanvasContext, drawLine, clearCanvas]);

  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const container = canvas.parentElement;
      if (container) {
        const tempCanvas = document.createElement('canvas');
        const tempCtx = tempCanvas.getContext('2d');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        if (tempCtx) {
          tempCtx.drawImage(canvas, 0, 0);
        }

        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = CANVAS_BG;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          if (tempCanvas.width > 0 && tempCanvas.height > 0) {
            ctx.drawImage(tempCanvas, 0, 0, canvas.width, canvas.height);
          }
        }
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="canvas-container">
      {isDrawer && isPlaying && (
        <div className="toolbar">
          <div className="tool-group">
            <button
              className={`tool-btn ${tool === 'pen' ? 'active' : ''}`}
              onClick={() => setTool('pen')}
            >
              ✏️ 画笔
            </button>
            <button
              className={`tool-btn ${tool === 'eraser' ? 'active' : ''}`}
              onClick={() => setTool('eraser')}
            >
              🧹 橡皮擦
            </button>
          </div>
          <div className="color-picker">
            {COLORS.map((c) => (
              <button
                key={c}
                className={`color-btn ${color === c ? 'active' : ''}`}
                style={{ backgroundColor: c }}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
          <div className="size-slider">
            <label>粗细:</label>
            <input
              type="range"
              min="1"
              max="20"
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
            />
            <span>{size}</span>
          </div>
          <button className="clear-btn" onClick={handleClear}>
            🗑️ 清空
          </button>
        </div>
      )}
      <div className="canvas-wrapper">
        <canvas
          ref={canvasRef}
          className="drawing-canvas"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          style={{ cursor: isDrawer && isPlaying ? 'crosshair' : 'default' }}
        />
      </div>
    </div>
  );
};

export default DrawingCanvas;
