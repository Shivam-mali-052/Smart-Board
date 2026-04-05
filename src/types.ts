import { Timestamp } from 'firebase/firestore';

export type Role = 'Teacher' | 'Student';

export interface Point {
  x: number;
  y: number;
}

export interface Stroke {
  id?: string;
  points: Point[];
  color: string;
  lineWidth: number;
  userId: string;
  createdAt: Timestamp;
}

export interface Message {
  id?: string;
  text: string;
  userId: string;
  userName: string;
  createdAt: Timestamp;
}

export interface Note {
  id?: string;
  text: string;
  x: number;
  y: number;
  color: string;
  userId: string;
  createdAt: Timestamp;
}

export interface User {
  id: string;
  name: string;
  role: Role;
  lastSeen: Timestamp;
  peerId?: string;
}

export interface TimerState {
  timeLeft: number;
  isRunning: boolean;
  lastUpdated: Timestamp;
}

export interface Room {
  id: string;
  name: string;
  createdAt: Timestamp;
  timer: TimerState;
}
