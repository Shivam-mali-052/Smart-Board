import React, { useState } from 'react';
import { db, loginAnonymously } from '../firebase';
import { doc, setDoc, getDoc, Timestamp } from 'firebase/firestore';
import { Role } from '../types';
import { Layout, Users, UserCheck, ArrowRight, Sparkles } from 'lucide-react';
import { cn } from '../lib/utils';

interface LandingProps {
  onJoin: (roomId: string, userName: string, role: Role) => void;
}

export default function Landing({ onJoin }: LandingProps) {
  const [roomId, setRoomId] = useState('');
  const [userName, setUserName] = useState('');
  const [role, setRole] = useState<Role>('Student');
  const [loading, setLoading] = useState(false);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId.trim() || !userName.trim()) return;

    setLoading(true);
    try {
      const user = await loginAnonymously();
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnap = await getDoc(roomRef);

      if (!roomSnap.exists()) {
        // Create room if it doesn't exist
        await setDoc(roomRef, {
          name: `Room ${roomId}`,
          createdAt: Timestamp.now(),
          timer: {
            timeLeft: 25 * 60,
            isRunning: false,
            lastUpdated: Timestamp.now()
          }
        });
      }

      // Add user to room
      await setDoc(doc(db, 'rooms', roomId, 'users', user.uid), {
        name: userName,
        role,
        lastSeen: Timestamp.now()
      });

      onJoin(roomId, userName, role);
    } catch (error: any) {
      console.error("Error joining room:", error);
      if (error.code === 'auth/admin-restricted-operation') {
        alert("Anonymous authentication is not enabled in the Firebase console. Please enable it under Authentication > Sign-in method.");
      } else {
        alert("Failed to join room. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 text-white rounded-2xl shadow-xl shadow-blue-200 mb-6">
            <Layout size={32} />
          </div>
          <h1 className="text-4xl font-bold text-slate-900 mb-3 tracking-tight">SmartBoard</h1>
          <p className="text-slate-500 text-lg">Real-time collaborative whiteboard for teams.</p>
        </div>

        <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 p-8">
          <form onSubmit={handleJoin} className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Display Name</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <UserCheck size={18} />
                </div>
                <input
                  type="text"
                  required
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Room Code</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Users size={18} />
                </div>
                <input
                  type="text"
                  required
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  placeholder="Enter room code (e.g. TEAM-1)"
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-3">Your Role</label>
              <div className="grid grid-cols-2 gap-4">
                {(['Student', 'Teacher'] as Role[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={cn(
                      "py-3 px-4 rounded-xl border-2 transition-all font-medium flex items-center justify-center gap-2",
                      role === r 
                        ? "bg-blue-50 border-blue-600 text-blue-700 shadow-sm" 
                        : "bg-white border-slate-100 text-slate-500 hover:border-slate-200"
                    )}
                  >
                    {r === 'Teacher' && <Sparkles size={16} />}
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-blue-600 text-white rounded-xl font-bold text-lg shadow-lg shadow-blue-200 hover:bg-blue-700 hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:translate-y-0"
            >
              {loading ? 'Joining...' : 'Join Room'}
              {!loading && <ArrowRight size={20} />}
            </button>
          </form>
        </div>

        <p className="text-center mt-8 text-slate-400 text-sm">
          No account needed. Just pick a name and start collaborating.
        </p>
      </div>
    </div>
  );
}
