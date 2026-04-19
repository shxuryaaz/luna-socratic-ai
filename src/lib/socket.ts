import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export const getSocket = () => {
  if (!socket) {
    socket = io();
  }
  return socket;
};

export const joinSession = (sessionId: string) => {
  const s = getSocket();
  s.emit('join_session', sessionId);
};

export const leaveSession = (sessionId: string) => {
  const s = getSocket();
  s.emit('leave_session', sessionId);
};

export const submitAnswer = (sessionId: string, answer: string) => {
  const s = getSocket();
  s.emit('submit_answer', { sessionId, answer });
};

export const startMission = (sessionId: string) => {
  getSocket().emit('start_mission', sessionId);
};
