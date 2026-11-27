import { io } from 'socket.io-client';
import { API_URL } from '../services/api';

let socketInstance = null;

/**
 * Create and connect a Socket.IO client authenticated with the user's JWT.
 * @param {string} token
 * @returns {import('socket.io-client').Socket}
 */
export const connectSocket = (token) => {
  if (socketInstance) {
    socketInstance.removeAllListeners();
    socketInstance.disconnect();
    socketInstance = null;
  }

  socketInstance = io(API_URL, {
    auth: token ? { token } : undefined,
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
  });

  return socketInstance;
};

/**
 * Disconnect and clean up the active Socket.IO client.
 */
export const disconnectSocket = () => {
  if (socketInstance) {
    socketInstance.removeAllListeners();
    socketInstance.disconnect();
    socketInstance = null;
  }
};

/**
 * Retrieve the active Socket.IO client instance.
 * @returns {import('socket.io-client').Socket | null}
 */
export const getSocket = () => socketInstance;
