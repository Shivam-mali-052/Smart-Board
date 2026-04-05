import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { doc, onSnapshot, updateDoc, Timestamp } from 'firebase/firestore';
import { TimerState, Role } from '../types';
import { Play, Pause, RotateCcw, Clock, Plus, Minus } from 'lucide-react';
import { cn } from '../lib/utils';

interface TimerProps {
  roomId: string;
  role: Role;
}

const DEFAULT_TIME = 25 * 60;
const ADJUST_STEP = 60; // 1 minute

export default function Timer({ roomId, role }: TimerProps) {
  const [timer, setTimer] = useState<TimerState | null>(null);

  useEffect(() => {
    const roomRef = doc(db, 'rooms', roomId);
    const unsubscribe = onSnapshot(roomRef, (snapshot) => {
      const data = snapshot.data();
      if (data?.timer) {
        setTimer(data.timer as TimerState);
      }
    });

    return () => unsubscribe();
  }, [roomId]);

  // Local countdown logic
  useEffect(() => {
    if (!timer?.isRunning || timer.timeLeft <= 0) return;

    const interval = setInterval(() => {
      // We don't update Firestore every second to avoid quota issues.
      // Instead, we just update local state.
      // The teacher's client will occasionally sync the "true" time.
      setTimer(prev => prev ? { ...prev, timeLeft: Math.max(0, prev.timeLeft - 1) } : null);
    }, 1000);

    return () => clearInterval(interval);
  }, [timer?.isRunning]);

  const updateTimer = async (updates: Partial<TimerState>) => {
    if (role !== 'Teacher') return;
    try {
      await updateDoc(doc(db, 'rooms', roomId), {
        'timer.timeLeft': updates.timeLeft ?? timer?.timeLeft ?? DEFAULT_TIME,
        'timer.isRunning': updates.isRunning ?? timer?.isRunning ?? false,
        'timer.lastUpdated': Timestamp.now()
      });
    } catch (error) {
      console.error("Error updating timer:", error);
    }
  };

  const adjustTime = (amount: number) => {
    if (!timer) return;
    const newTime = Math.max(0, timer.timeLeft + amount);
    updateTimer({ timeLeft: newTime });
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (!timer) return null;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
          <Clock size={20} />
        </div>
        <h3 className="font-semibold text-slate-800">Timer</h3>
      </div>

      <div className="flex items-center justify-center gap-4 mb-6">
        {role === 'Teacher' && (
          <button
            onClick={() => adjustTime(-ADJUST_STEP)}
            className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg transition-colors"
            title="Decrease 1 minute"
          >
            <Minus size={20} />
          </button>
        )}
        
        <div className="text-4xl font-mono font-bold text-slate-800 tracking-wider">
          {formatTime(timer.timeLeft)}
        </div>

        {role === 'Teacher' && (
          <button
            onClick={() => adjustTime(ADJUST_STEP)}
            className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg transition-colors"
            title="Increase 1 minute"
          >
            <Plus size={20} />
          </button>
        )}
      </div>

      {role === 'Teacher' && (
        <div className="flex justify-center gap-3">
          <button
            onClick={() => updateTimer({ isRunning: !timer.isRunning })}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-2 rounded-lg transition-all font-medium",
              timer.isRunning 
                ? "bg-amber-50 text-amber-600 hover:bg-amber-100" 
                : "bg-blue-600 text-white hover:bg-blue-700"
            )}
          >
            {timer.isRunning ? <Pause size={18} /> : <Play size={18} />}
            {timer.isRunning ? 'Pause' : 'Start'}
          </button>
          <button
            onClick={() => updateTimer({ timeLeft: DEFAULT_TIME, isRunning: false })}
            className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
            title="Reset"
          >
            <RotateCcw size={20} />
          </button>
        </div>
      )}

      {role === 'Student' && (
        <div className="text-center text-xs text-slate-400 italic">
          Controlled by Teacher
        </div>
      )}
    </div>
  );
}
