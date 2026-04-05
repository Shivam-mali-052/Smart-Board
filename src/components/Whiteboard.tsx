import React, { useRef, useEffect, useState, useCallback } from 'react';
import { db } from '../firebase';
import { collection, onSnapshot, addDoc, query, orderBy, Timestamp, deleteDoc, getDocs } from 'firebase/firestore';
import { Stroke, Point, Role } from '../types';
import { Eraser, Pencil, Palette, Trash2, Download } from 'lucide-react';
import { cn } from '../lib/utils';
import { handleFirestoreError, OperationType } from '../lib/firebase-utils';

interface WhiteboardProps {
  roomId: string;
  userId: string;
  role: Role;
}

const COLORS = ['#000000', '#ef4444', '#22c55e', '#3b82f6', '#f59e0b', '#8b5cf6'];
const LINE_WIDTHS = [2, 4, 8, 16, 32, 64];

export default function Whiteboard({ roomId, userId, role }: WhiteboardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState<'pencil' | 'eraser'>('pencil');
  const [color, setColor] = useState(COLORS[0]);
  const [lastColor, setLastColor] = useState(COLORS[0]);
  const [lineWidth, setLineWidth] = useState(LINE_WIDTHS[1]);
  const [currentStroke, setCurrentStroke] = useState<Point[]>([]);
  const [strokes, setStrokes] = useState<Stroke[]>([]);

  // Sync strokes from Firestore
  useEffect(() => {
    const strokesRef = collection(db, 'rooms', roomId, 'strokes');
    const q = query(strokesRef, orderBy('createdAt', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newStrokes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Stroke));
      setStrokes(newStrokes);
    });

    return () => unsubscribe();
  }, [roomId]);

  const handleColorChange = (newColor: string) => {
    setColor(newColor);
    setLastColor(newColor);
    setTool('pencil');
  };

  const handleToolChange = (newTool: 'pencil' | 'eraser') => {
    setTool(newTool);
    if (newTool === 'eraser') {
      setColor('#ffffff');
    } else {
      setColor(lastColor);
    }
  };

  // Draw strokes on canvas
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Draw historical strokes
    strokes.forEach(stroke => {
      if (stroke.points.length < 2) return;
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.lineWidth;
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      stroke.points.forEach(point => ctx.lineTo(point.x, point.y));
      ctx.stroke();
    });

    // Draw current stroke
    if (currentStroke.length > 1) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.moveTo(currentStroke[0].x, currentStroke[0].y);
      currentStroke.forEach(point => ctx.lineTo(point.x, point.y));
      ctx.stroke();
    }
  }, [strokes, currentStroke, color, lineWidth]);

  useEffect(() => {
    draw();
  }, [draw]);

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    const point = getCoordinates(e);
    setCurrentStroke([point]);
  };

  const handleDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const point = getCoordinates(e);
    setCurrentStroke(prev => [...prev, point]);
  };

  const stopDrawing = async () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    if (currentStroke.length > 1) {
      const stroke: Stroke = {
        points: currentStroke,
        color,
        lineWidth,
        userId,
        createdAt: Timestamp.now()
      };

      try {
        await addDoc(collection(db, 'rooms', roomId, 'strokes'), stroke);
      } catch (error) {
        console.error("Error adding stroke:", error);
      }
    }
    setCurrentStroke([]);
  };

  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const clearBoard = async () => {
    const strokesPath = `rooms/${roomId}/strokes`;
    try {
      const strokesRef = collection(db, 'rooms', roomId, 'strokes');
      const snapshot = await getDocs(strokesRef);
      const deletePromises = snapshot.docs.map(doc => deleteDoc(doc.ref));
      await Promise.all(deletePromises);
      setShowClearConfirm(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, strokesPath);
    }
  };

  const exportAsImage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `whiteboard-${roomId}.png`;
    link.href = canvas.toDataURL();
    link.click();
  };

  // Resize canvas to fit container
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas || !canvas.parentElement) return;
      canvas.width = canvas.parentElement.clientWidth;
      canvas.height = canvas.parentElement.clientHeight;
      draw();
    };

    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, [draw]);

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden relative">
      {/* Toolbar */}
      <div className="flex items-center justify-between p-3 border-b border-slate-100 bg-slate-50/50">
        <div className="flex items-center gap-4">
          <div className="flex items-center bg-white rounded-lg border border-slate-200 p-1 shadow-sm">
            <button
              onClick={() => handleToolChange('pencil')}
              className={cn(
                "p-2 rounded-md transition-colors",
                tool === 'pencil' ? "bg-blue-100 text-blue-600" : "text-slate-500 hover:bg-slate-50"
              )}
              title="Pencil"
            >
              <Pencil size={18} />
            </button>
            <button
              onClick={() => handleToolChange('eraser')}
              className={cn(
                "p-2 rounded-md transition-colors",
                tool === 'eraser' ? "bg-blue-100 text-blue-600" : "text-slate-500 hover:bg-slate-50"
              )}
              title="Eraser"
            >
              <Eraser size={18} />
            </button>
          </div>

          <div className="flex items-center bg-white rounded-lg border border-slate-200 p-1 shadow-sm">
            {COLORS.map(c => (
              <button
                key={c}
                onClick={() => handleColorChange(c)}
                className={cn(
                  "w-6 h-6 rounded-md m-0.5 transition-transform hover:scale-110",
                  color === c && tool === 'pencil' && "ring-2 ring-slate-400 ring-offset-1"
                )}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <div className="flex items-center bg-white rounded-lg border border-slate-200 p-1 shadow-sm overflow-x-auto max-w-[200px]">
            {LINE_WIDTHS.map(w => (
              <button
                key={w}
                onClick={() => setLineWidth(w)}
                className={cn(
                  "w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-md hover:bg-slate-50 transition-colors",
                  lineWidth === w && "bg-slate-100 text-blue-600"
                )}
                title={`Size: ${w}px`}
              >
                <div 
                  className="rounded-full bg-current" 
                  style={{ 
                    width: Math.min(24, w), 
                    height: Math.min(24, w) 
                  }} 
                />
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportAsImage}
            className="flex items-center gap-2 px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg transition-all border border-transparent hover:border-slate-200"
            title="Export as PNG"
          >
            <Download size={18} />
            <span className="text-xs font-semibold">Export</span>
          </button>
          <div className="relative">
            <button
              onClick={() => setShowClearConfirm(!showClearConfirm)}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all border border-transparent",
                showClearConfirm 
                  ? "bg-red-600 text-white shadow-lg" 
                  : "text-red-500 hover:bg-red-50 hover:border-red-100"
              )}
              title="Clear Board"
            >
              <Trash2 size={18} />
              <span className="text-xs font-semibold">
                {showClearConfirm ? 'Confirm Clear?' : 'Clear Canvas'}
              </span>
            </button>
            {showClearConfirm && (
              <div className="absolute top-full left-0 mt-2 flex gap-2">
                <button
                  onClick={clearBoard}
                  className="px-3 py-1 bg-red-600 text-white text-[10px] font-bold rounded-md shadow-lg hover:bg-red-700 uppercase"
                >
                  Yes, Clear All
                </button>
                <button
                  onClick={() => setShowClearConfirm(false)}
                  className="px-3 py-1 bg-slate-100 text-slate-600 text-[10px] font-bold rounded-md shadow-lg hover:bg-slate-200 uppercase"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 relative cursor-crosshair touch-none overflow-hidden">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={handleDrawing}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={handleDrawing}
          onTouchEnd={stopDrawing}
          className="absolute inset-0"
        />
      </div>
    </div>
  );
}
