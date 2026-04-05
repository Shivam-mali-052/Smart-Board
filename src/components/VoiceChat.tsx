import React, { useEffect, useRef, useState } from 'react';
import Peer, { MediaConnection } from 'peerjs';
import { db } from '../firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { User } from '../types';
import { Mic, MicOff, Phone, PhoneOff, Volume2 } from 'lucide-react';
import { cn } from '../lib/utils';

interface VoiceChatProps {
  roomId: string;
  userId: string;
  activeUsers: User[];
}

export default function VoiceChat({ roomId, userId, activeUsers }: VoiceChatProps) {
  const [peer, setPeer] = useState<Peer | null>(null);
  const [myStream, setMyStream] = useState<MediaStream | null>(null);
  const [isJoined, setIsJoined] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [calls, setCalls] = useState<Map<string, MediaConnection>>(new Map());
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map());
  
  const audioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());

  useEffect(() => {
    return () => {
      if (peer) {
        peer.destroy();
      }
      if (myStream) {
        myStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [peer, myStream]);

  const joinVoice = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMyStream(stream);

      const newPeer = new Peer();
      
      newPeer.on('open', (id) => {
        setPeer(newPeer);
        // Update user document with peerId
        updateDoc(doc(db, 'rooms', roomId, 'users', userId), {
          peerId: id
        });
      });

      newPeer.on('call', (call) => {
        call.answer(stream);
        call.on('stream', (remoteStream) => {
          setRemoteStreams(prev => new Map(prev).set(call.peer, remoteStream));
        });
        setCalls(prev => new Map(prev).set(call.peer, call));
      });

      setIsJoined(true);
    } catch (error: any) {
      console.error("Error joining voice chat:", error);
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError' || error.message === 'Permission denied') {
        alert("Microphone access was denied. Please click the camera/mic icon in your browser's address bar to allow access for this site, then try again.");
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        alert("No microphone was found on your device.");
      } else {
        alert("Could not access microphone: " + error.message);
      }
    }
  };

  const leaveVoice = async () => {
    if (peer) {
      peer.destroy();
      setPeer(null);
    }
    if (myStream) {
      myStream.getTracks().forEach(track => track.stop());
      setMyStream(null);
    }
    // Remove peerId from user document
    await updateDoc(doc(db, 'rooms', roomId, 'users', userId), {
      peerId: null
    });
    
    setCalls(new Map());
    setRemoteStreams(new Map());
    setIsJoined(false);
    setIsMuted(false);
  };

  const toggleMute = () => {
    if (myStream) {
      myStream.getAudioTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsMuted(!isMuted);
    }
  };

  // Call other users who are in voice
  useEffect(() => {
    if (!isJoined || !peer || !myStream) return;

    activeUsers.forEach(user => {
      if (user.id !== userId && user.peerId && !calls.has(user.peerId)) {
        const call = peer.call(user.peerId, myStream);
        call.on('stream', (remoteStream) => {
          setRemoteStreams(prev => new Map(prev).set(user.peerId!, remoteStream));
        });
        setCalls(prev => new Map(prev).set(user.peerId!, call));
      }
    });
  }, [activeUsers, isJoined, peer, myStream, userId, calls]);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-green-50 text-green-600 rounded-lg">
            <Volume2 size={20} />
          </div>
          <h3 className="font-semibold text-slate-800">Voice Chat</h3>
        </div>
        {isJoined && (
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            <span className="text-[10px] font-bold text-green-600 uppercase tracking-wider">Live</span>
          </div>
        )}
      </div>

      <div className="flex gap-2">
        {!isJoined ? (
          <button
            onClick={joinVoice}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-all shadow-md shadow-blue-100"
          >
            <Phone size={18} />
            Join Voice
          </button>
        ) : (
          <>
            <button
              onClick={toggleMute}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-semibold transition-all border",
                isMuted 
                  ? "bg-red-50 border-red-200 text-red-600" 
                  : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
              )}
            >
              {isMuted ? <MicOff size={18} /> : <Mic size={18} />}
              {isMuted ? 'Unmute' : 'Mute'}
            </button>
            <button
              onClick={leaveVoice}
              className="px-4 py-2.5 bg-red-600 text-white rounded-xl font-semibold hover:bg-red-700 transition-all shadow-md shadow-red-100"
              title="Leave Voice"
            >
              <PhoneOff size={18} />
            </button>
          </>
        )}
      </div>

      {/* Hidden audio elements for remote streams */}
      {Array.from(remoteStreams.entries()).map(([peerId, stream]) => (
        <audio
          key={peerId}
          autoPlay
          ref={el => {
            if (el) {
              el.srcObject = stream;
              audioRefs.current.set(peerId, el);
            }
          }}
        />
      ))}

      {isJoined && (
        <div className="mt-4 pt-4 border-t border-slate-100">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-2">In Call:</p>
          <div className="flex flex-wrap gap-2">
            <div className="px-2 py-1 bg-blue-50 text-blue-600 rounded-md text-[10px] font-bold border border-blue-100">
              You
            </div>
            {activeUsers.filter(u => u.peerId && u.id !== userId).map(user => (
              <div key={user.id} className="px-2 py-1 bg-slate-50 text-slate-600 rounded-md text-[10px] font-bold border border-slate-200">
                {user.name}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
