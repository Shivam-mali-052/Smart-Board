import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, Timestamp, getDocs } from 'firebase/firestore';
import { Note, Role } from '../types';
import { Plus, X, GripHorizontal, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { handleFirestoreError, OperationType } from '../lib/firebase-utils';

interface StickyNotesProps {
  roomId: string;
  userId: string;
  role: Role;
}

const NOTE_COLORS = [
  'bg-yellow-100 border-yellow-200',
  'bg-blue-100 border-blue-200',
  'bg-green-100 border-green-200',
  'bg-pink-100 border-pink-200',
  'bg-purple-100 border-purple-200',
];

export default function StickyNotes({ roomId, userId, role }: StickyNotesProps) {
  const [notes, setNotes] = useState<Note[]>([]);

  useEffect(() => {
    const notesRef = collection(db, 'rooms', roomId, 'notes');
    const unsubscribe = onSnapshot(notesRef, (snapshot) => {
      const newNotes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Note));
      setNotes(newNotes);
    });

    return () => unsubscribe();
  }, [roomId]);

  const addNote = async () => {
    try {
      await addDoc(collection(db, 'rooms', roomId, 'notes'), {
        text: '',
        x: 100 + Math.random() * 200,
        y: 100 + Math.random() * 200,
        color: NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)],
        userId,
        createdAt: Timestamp.now()
      });
    } catch (error) {
      console.error("Error adding note:", error);
    }
  };

  const updateNoteText = async (id: string, text: string) => {
    try {
      await updateDoc(doc(db, 'rooms', roomId, 'notes', id), { text });
    } catch (error) {
      console.error("Error updating note text:", error);
    }
  };

  const deleteNote = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'rooms', roomId, 'notes', id));
    } catch (error) {
      console.error("Error deleting note:", error);
    }
  };

  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const clearAllNotes = async () => {
    const notesPath = `rooms/${roomId}/notes`;
    try {
      const notesRef = collection(db, 'rooms', roomId, 'notes');
      const snapshot = await getDocs(notesRef);
      const deletePromises = snapshot.docs.map(doc => deleteDoc(doc.ref));
      await Promise.all(deletePromises);
      setShowClearConfirm(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, notesPath);
    }
  };

  const handleDragEnd = async (id: string, info: any) => {
    try {
      const note = notes.find(n => n.id === id);
      if (!note) return;
      await updateDoc(doc(db, 'rooms', roomId, 'notes', id), {
        x: note.x + info.offset.x,
        y: note.y + info.offset.y
      });
    } catch (error) {
      console.error("Error updating note position:", error);
    }
  };

  return (
    <>
      <div className="absolute bottom-6 right-6 flex flex-col items-end gap-3 z-50 pointer-events-auto">
        {notes.length > 0 && (
          <div className="flex items-center gap-2">
            {showClearConfirm && (
              <div className="flex gap-2 bg-white p-2 rounded-xl shadow-xl border border-slate-200 animate-in slide-in-from-right-4">
                <button
                  onClick={clearAllNotes}
                  className="px-3 py-1.5 bg-red-600 text-white text-[10px] font-bold rounded-lg hover:bg-red-700 uppercase"
                >
                  Confirm Clear
                </button>
                <button
                  onClick={() => setShowClearConfirm(false)}
                  className="px-3 py-1.5 bg-slate-100 text-slate-600 text-[10px] font-bold rounded-lg hover:bg-slate-200 uppercase"
                >
                  Cancel
                </button>
              </div>
            )}
            <button
              onClick={() => setShowClearConfirm(!showClearConfirm)}
              className={cn(
                "w-12 h-12 rounded-full shadow-lg hover:shadow-xl hover:scale-110 transition-all flex items-center justify-center",
                showClearConfirm ? "bg-red-600 text-white" : "bg-red-500 text-white"
              )}
              title="Clear All Notes"
            >
              <Trash2 size={20} />
            </button>
          </div>
        )}
        <button
          onClick={addNote}
          className="w-12 h-12 bg-yellow-400 text-yellow-900 rounded-full shadow-lg hover:shadow-xl hover:scale-110 transition-all flex items-center justify-center"
          title="Add Note"
        >
          <Plus size={24} />
        </button>
      </div>

      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <AnimatePresence>
          {notes.map((note) => (
            <motion.div
              key={note.id}
              drag
              dragMomentum={false}
              onDragEnd={(_, info) => handleDragEnd(note.id!, info)}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1, x: note.x, y: note.y }}
              exit={{ scale: 0, opacity: 0 }}
              className={cn(
                "absolute w-48 p-3 rounded-lg shadow-md border pointer-events-auto cursor-default",
                note.color
              )}
              style={{ left: 0, top: 0 }}
            >
              <div className="flex items-center justify-between mb-2 opacity-40 hover:opacity-100 transition-opacity">
                <GripHorizontal size={14} className="cursor-grab active:cursor-grabbing" />
                <button onClick={() => deleteNote(note.id!)} className="hover:text-red-600">
                  <X size={14} />
                </button>
              </div>
              <textarea
                value={note.text}
                onChange={(e) => updateNoteText(note.id!, e.target.value)}
                placeholder="Write something..."
                className="w-full bg-transparent border-none resize-none focus:outline-none text-sm text-slate-800 placeholder:text-slate-400"
                rows={4}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
