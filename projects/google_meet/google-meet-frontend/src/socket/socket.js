import { io } from 'socket.io-client';
import { SOCKET_URL } from '../utils/constants.js';
import { getStoredToken } from '../services/api.js';

let socketInstance = null;

export const connectSocket = (tokenOverride) => {
  const token = tokenOverride || getStoredToken();

  if (socketInstance) {
    if (token && socketInstance.auth?.token !== token) {
      socketInstance.auth = { token };
      if (socketInstance.connected) {
        socketInstance.disconnect();
      }
      socketInstance.connect();
    } else if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  socketInstance = io(SOCKET_URL, {
    auth: token ? { token } : {},
    withCredentials: true,
    transports: ['websocket', 'polling'],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 5
  });

  return socketInstance;
};

export const getSocket = () => socketInstance;

export const disconnectSocket = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
};
