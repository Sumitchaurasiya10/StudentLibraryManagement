import io, { Socket } from 'socket.io-client';
import * as Notifications from 'expo-notifications';
import { API_URL } from '../api/client';

let socket: Socket | null = null;

export const initSocket = (token: string) => {
  if (socket) {
    socket.disconnect();
  }

  // Socket url is server host base (removes /api/v1)
  const socketUrl = API_URL.replace('/api/v1', '');

  const newSocket = io(socketUrl, {
    transports: ['websocket'],
    auth: { token },
  });

  newSocket.on('connect', () => {
    console.log('[Socket] Socket.io client connected successfully');
  });

  newSocket.on('notification', async (data: any) => {
    console.log('[Socket] Real-time notification payload received:', data);
    
    // Schedule a local push notification
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: data.title || 'Library Notification',
          body: data.body || '',
          data: { data },
        },
        trigger: null, // Trigger immediately
      });
    } catch (e) {
      console.error('[Socket] Failed to schedule local push alert:', e);
    }
  });

  newSocket.on('disconnect', () => {
    console.log('[Socket] Socket.io client disconnected');
  });

  socket = newSocket;
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
