import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Message from '../models/Message.js';

let io = null;
// Maps userId (string) -> Set of active socket IDs for that user
const userSocketMap = new Map();

/**
 * Parse a specific cookie value from a raw Cookie header string.
 * @param {string | undefined} cookieHeader
 * @param {string} name
 * @returns {string | null}
 */
const parseCookie = (cookieHeader, name) => {
  if (!cookieHeader) return null;
  const cookies = cookieHeader.split(';');
  for (const cookie of cookies) {
    const [key, ...valueParts] = cookie.trim().split('=');
    if (key === name) {
      return decodeURIComponent(valueParts.join('='));
    }
  }
  return null;
};

/**
 * Extract JWT from socket handshake (auth payload, Authorization header, or cookie).
 * @param {import('socket.io').Socket} socket
 * @returns {string | null}
 */
const extractSocketToken = (socket) => {
  if (socket.handshake.auth?.token) {
    const raw = socket.handshake.auth.token;
    return raw.startsWith('Bearer ') ? raw.slice(7).trim() : raw.trim();
  }

  const authHeader = socket.handshake.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  return parseCookie(socket.handshake.headers?.cookie, 'jwt');
};

/**
 * Get all active socket IDs for a given user ID.
 * @param {string} userId
 * @returns {string[]}
 */
export const getUserSocketIds = (userId) => {
  const sockets = userSocketMap.get(userId?.toString());
  return sockets ? Array.from(sockets) : [];
};

/**
 * Get all currently online user IDs.
 * @returns {string[]}
 */
export const getOnlineUserIds = () => Array.from(userSocketMap.keys());

/**
 * Get the active Socket.IO server instance.
 * @returns {Server | null}
 */
export const getIO = () => io;

/**
 * Emit an event exclusively to all active sockets belonging to a target user.
 * @param {string} userId
 * @param {string} event
 * @param {unknown} payload
 */
export const emitToUser = (userId, event, payload) => {
  if (!io || !userId) return;
  const socketIds = getUserSocketIds(userId);
  for (const socketId of socketIds) {
    io.to(socketId).emit(event, payload);
  }
};

/**
 * Initialize and configure Socket.IO on top of an HTTP server.
 * @param {import('http').Server} httpServer
 * @returns {Server}
 */
export const initSocket = (httpServer) => {
  userSocketMap.clear();

  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // Authenticate every socket connection with JWT
  io.use(async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        return next(new Error('Unauthorized access: Authentication token missing'));
      }

      const secret = process.env.JWT_SECRET;
      if (!secret) {
        return next(new Error('Server authentication configuration error'));
      }

      const decoded = jwt.verify(token, secret);
      if (!decoded?.userId || !mongoose.Types.ObjectId.isValid(decoded.userId)) {
        return next(new Error('Unauthorized access: Invalid token payload'));
      }

      const user = await User.findById(decoded.userId).select('-password');
      if (!user) {
        return next(new Error('Unauthorized access: User not found'));
      }

      socket.userId = user._id.toString();
      socket.user = user;
      next();
    } catch {
      next(new Error('Unauthorized access: Invalid or expired token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.userId;

    const existingSockets = userSocketMap.get(userId);
    const wasOffline = !existingSockets || existingSockets.size === 0;

    if (!existingSockets) {
      userSocketMap.set(userId, new Set([socket.id]));
    } else {
      existingSockets.add(socket.id);
    }

    if (wasOffline) {
      await User.findByIdAndUpdate(userId, { isOnline: true });
      io.emit('userOnline', {
        userId,
        isOnline: true,
        onlineUsers: getOnlineUserIds(),
      });
    } else {
      socket.emit('userOnline', {
        userId,
        isOnline: true,
        onlineUsers: getOnlineUserIds(),
      });
    }

    // Real-time message sending: save in MongoDB before delivering to receiver
    socket.on('sendMessage', async (data, callback) => {
      try {
        const { receiverId, text } = data || {};

        if (!receiverId || !mongoose.Types.ObjectId.isValid(receiverId)) {
          const err = { success: false, message: 'Invalid receiver MongoDB ObjectId' };
          if (typeof callback === 'function') return callback(err);
          return socket.emit('messageError', err);
        }

        if (receiverId.toString() === userId) {
          const err = { success: false, message: 'Cannot send a message to yourself' };
          if (typeof callback === 'function') return callback(err);
          return socket.emit('messageError', err);
        }

        if (typeof text !== 'string' || text.trim().length === 0) {
          const err = { success: false, message: 'Message text is required' };
          if (typeof callback === 'function') return callback(err);
          return socket.emit('messageError', err);
        }

        const receiverExists = await User.exists({ _id: receiverId });
        if (!receiverExists) {
          const err = { success: false, message: 'Receiver user not found' };
          if (typeof callback === 'function') return callback(err);
          return socket.emit('messageError', err);
        }

        const savedMessage = await Message.create({
          sender: userId,
          receiver: receiverId,
          text: text.trim(),
        });

        // Deliver exclusively to the intended receiver
        emitToUser(receiverId.toString(), 'receiveMessage', savedMessage);

        if (typeof callback === 'function') {
          callback({ success: true, message: savedMessage });
        }
      } catch (error) {
        const err = { success: false, message: error.message || 'Failed to send message' };
        if (typeof callback === 'function') return callback(err);
        socket.emit('messageError', err);
      }
    });

    // Real-time message seen acknowledgment
    socket.on('messageSeen', async (data, callback) => {
      try {
        const { senderId, messageIds } = data || {};

        if (!senderId || !mongoose.Types.ObjectId.isValid(senderId)) {
          const err = { success: false, message: 'Invalid sender MongoDB ObjectId' };
          if (typeof callback === 'function') return callback(err);
          return socket.emit('messageError', err);
        }

        const filter = {
          sender: senderId,
          receiver: userId,
          isSeen: false,
        };

        let validIds;
        if (Array.isArray(messageIds) && messageIds.length > 0) {
          validIds = messageIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
          if (validIds.length === 0) {
            const err = { success: false, message: 'No valid message IDs provided' };
            if (typeof callback === 'function') return callback(err);
            return socket.emit('messageError', err);
          }
          filter._id = { $in: validIds };
        }

        const result = await Message.updateMany(filter, { $set: { isSeen: true } });

        emitToUser(senderId.toString(), 'messageSeen', {
          senderId: senderId.toString(),
          seenBy: userId,
          messageIds: validIds,
          modifiedCount: result.modifiedCount,
          seenAt: new Date(),
        });

        if (typeof callback === 'function') {
          callback({ success: true, modifiedCount: result.modifiedCount });
        }
      } catch (error) {
        const err = { success: false, message: error.message || 'Failed to mark messages as seen' };
        if (typeof callback === 'function') return callback(err);
        socket.emit('messageError', err);
      }
    });

    socket.on('disconnect', async () => {
      const sockets = userSocketMap.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          userSocketMap.delete(userId);
          const lastSeen = new Date();
          await User.findByIdAndUpdate(userId, {
            isOnline: false,
            lastSeen,
          });
          io.emit('userOffline', {
            userId,
            isOnline: false,
            lastSeen,
            onlineUsers: getOnlineUserIds(),
          });
        }
      }
    });
  });

  return io;
};
