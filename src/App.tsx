import React, { useState, useEffect } from 'react';
import { auth, db } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, onSnapshot, query, orderBy, limit, doc, setDoc, Timestamp } from 'firebase/firestore';
import { Role, User } from './types';
import Landing from './components/Landing';
import Whiteboard from './components/Whiteboard';
import Chat from './components/Chat';
import StickyNotes from './components/StickyNotes';
import Timer from './components/Timer';
import VoiceChat from './components/VoiceChat';
import { LogOut, Users, Settings, Layout } from 'lucide-react';

export default function App() {
  const [roomData, setRoomData] = useState<{ roomId: string; userName: string; role: Role } | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [activeUsers, setActiveUsers] = useState<User[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUserId(user.uid);
      } else {
        setUserId(null);
        setRoomData(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!roomData?.roomId || !userId) return;

    const updateUserPresence = async () => {
      try {
        await setDoc(doc(db, 'rooms', roomData.roomId, 'users', userId), {
          name: roomData.userName,
          role: roomData.role,
          lastSeen: Timestamp.now()
        }, { merge: true });
      } catch (error) {
        console.error("Error updating presence:", error);
      }
    };

    updateUserPresence();
    const interval = setInterval(updateUserPresence, 30000); // Every 30 seconds
    return () => clearInterval(interval);
  }, [roomData?.roomId, userId, roomData?.userName, roomData?.role]);

  useEffect(() => {
    if (!roomData?.roomId) return;

    const usersRef = collection(db, 'rooms', roomData.roomId, 'users');
    const q = query(usersRef, orderBy('lastSeen', 'desc'), limit(20));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const users = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
      setActiveUsers(users);
    });

    return () => unsubscribe();
  }, [roomData?.roomId]);

  if (!roomData || !userId) {
    return <Landing onJoin={(roomId, userName, role) => setRoomData({ roomId, userName, role })} />;
  }

  return (
    <div className="h-screen bg-slate-50 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between shadow-sm z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-blue-100">
            <Layout size={20} />
          </div>
          <div>
            <h1 className="font-bold text-slate-900 leading-tight">SmartBoard</h1>
            <p className="text-xs text-slate-400 font-medium tracking-wide uppercase">Room: {roomData.roomId}</p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200">
            <Users size={16} className="text-slate-500" />
            <span className="text-sm font-bold text-slate-700">{activeUsers.length}</span>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Online</span>
          </div>

          <div className="flex -space-x-2">
            {activeUsers.slice(0, 5).map((user) => (
              <div 
                key={user.id}
                title={`${user.name} (${user.role})`}
                className="w-8 h-8 rounded-full bg-slate-100 border-2 border-white flex items-center justify-center text-[10px] font-bold text-slate-600 uppercase"
              >
                {user.name.charAt(0)}
              </div>
            ))}
            {activeUsers.length > 5 && (
              <div className="w-8 h-8 rounded-full bg-slate-200 border-2 border-white flex items-center justify-center text-[10px] font-bold text-slate-600">
                +{activeUsers.length - 5}
              </div>
            )}
          </div>

          <div className="h-8 w-px bg-slate-200" />

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-slate-900">{roomData.userName}</p>
              <p className="text-[10px] text-blue-600 font-bold uppercase tracking-wider">{roomData.role}</p>
            </div>
            <button 
              onClick={() => auth.signOut()}
              className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
              title="Leave Room"
            >
              <LogOut size={20} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden p-6 gap-6">
        {/* Left Side: Whiteboard */}
        <div className="flex-1 relative">
          <Whiteboard 
            roomId={roomData.roomId} 
            userId={userId} 
            role={roomData.role} 
          />
          <StickyNotes 
            roomId={roomData.roomId} 
            userId={userId} 
            role={roomData.role}
          />
        </div>

        {/* Right Side: Sidebar */}
        <div className="w-80 flex flex-col gap-6">
          <Timer 
            roomId={roomData.roomId} 
            role={roomData.role} 
          />
          <VoiceChat 
            roomId={roomData.roomId} 
            userId={userId} 
            activeUsers={activeUsers}
          />
          <div className="flex-1 min-h-0">
            <Chat 
              roomId={roomData.roomId} 
              userId={userId} 
              userName={roomData.userName} 
            />
          </div>
        </div>
      </main>
    </div>
  );
}
