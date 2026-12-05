import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { corsOptions } from './corsOptions.js';
import { registerSocketHandlers } from '../services/socketService.js';

const extractSocketToken = (socket) => {
  if (socket.handshake.auth && socket.handshake.auth.token) {
    return socket.handshake.auth.token;
  }

  const authHeader = socket.handshake.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.split(' ')[1];
  }

  const cookieHeader = socket.handshake.headers?.cookie;
  if (cookieHeader) {
    const cookies = cookieHeader.split(';').reduce((acc, item) => {
      const [key, ...rest] = item.trim().split('=');
      if (key) acc[key] = decodeURIComponent(rest.join('='));
      return acc;
    }, {});
    if (cookies.token) return cookies.token;
  }

  return null;
};

export const initializeSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: corsOptions,
    pingTimeout: 60000
  });

  io.use(async (socket, next) => {
    try {
      const rawToken = extractSocketToken(socket);
      if (!rawToken) {
        return next(new Error('Authentication error: token missing'));
      }

      const token = rawToken.startsWith('Bearer ') ? rawToken.split(' ')[1] : rawToken;
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        return next(new Error('Authentication error: user not found'));
      }

      socket.user = user;
      return next();
    } catch (error) {
      return next(new Error('Authentication error: invalid or expired token'));
    }
  });

  registerSocketHandlers(io);
  return io;
};
