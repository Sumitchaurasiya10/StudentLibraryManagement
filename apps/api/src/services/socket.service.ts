import { Server } from 'socket.io';
import { Server as HttpServer } from 'http';
import jwt from 'jsonwebtoken';

let io: Server | null = null;

export const initializeSocket = (server: HttpServer) => {
  io = new Server(server, {
    cors: {
      origin: '*',
      credentials: true,
    },
  });

  // Authentication middleware for Socket.io connections
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
    if (!token) {
      return next(new Error('Authentication error: No token provided'));
    }

    try {
      const secret = process.env.JWT_SECRET || 'dev_secret_key_123_please_change';
      const decoded = jwt.verify(token, secret) as any;
      socket.data.user = decoded;
      next();
    } catch (err) {
      return next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.user?.id;
    const role = socket.data.user?.role;
    console.log(`[Socket.io] Client connected: user_id=${userId}, role=${role}, socket_id=${socket.id}`);

    if (userId) {
      const roomName = `user_${userId}`;
      socket.join(roomName);
      console.log(`[Socket.io] User joined room ${roomName}`);
    }

    socket.on('disconnect', () => {
      console.log(`[Socket.io] Client disconnected: socket_id=${socket.id}`);
    });
  });

  return io;
};

/**
 * Emit real-time event to a specific student/user room
 */
export const emitToUser = (userId: string, eventName: string, data: any) => {
  if (!io) {
    console.warn('[Socket.io] Warning: Socket server not initialized yet.');
    return;
  }
  const roomName = `user_${userId}`;
  io.to(roomName).emit(eventName, data);
  console.log(`[Socket.io] Emitted event '${eventName}' to room '${roomName}'`);
};

/**
 * Broadcast an announcement/notification to all connected clients
 */
export const broadcastEvent = (eventName: string, data: any) => {
  if (!io) {
    console.warn('[Socket.io] Warning: Socket server not initialized.');
    return;
  }
  io.emit(eventName, data);
  console.log(`[Socket.io] Broadcast event '${eventName}' to all connections`);
};
