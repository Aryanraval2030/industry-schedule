import mongoose from 'mongoose';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { emitToUser } from '../socket/socket.js';

/**
 * @desc    Send a message from the authenticated user to a receiver
 * @route   POST /api/messages/send/:receiverId
 * @access  Private
 */
export const sendMessage = async (req, res, next) => {
  try {
    const senderId = req.user._id;
    const { receiverId } = req.params;
    const { text } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(receiverId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid MongoDB ObjectId for receiver.',
      });
    }

    if (receiverId === senderId.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot send a message to yourself.',
      });
    }

    if (typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Message text is required.',
      });
    }

    const receiver = await User.findById(receiverId).select('_id');
    if (!receiver) {
      return res.status(404).json({
        success: false,
        message: 'Receiver user not found.',
      });
    }

    const message = await Message.create({
      sender: senderId,
      receiver: receiverId,
      text: text.trim(),
    });

    // Emit real-time event exclusively to the receiver after saving to MongoDB
    emitToUser(receiverId, 'receiveMessage', message);

    return res.status(201).json({
      success: true,
      message: 'Message sent successfully.',
      data: message,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get chronological conversation history between authenticated user and :userId,
 *          and mark received unseen messages as seen.
 * @route   GET /api/messages/:userId
 * @access  Private
 */
export const getMessages = async (req, res, next) => {
  try {
    const currentUserId = req.user._id;
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid MongoDB ObjectId for user.',
      });
    }

    const otherUser = await User.findById(userId).select('_id');
    if (!otherUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    // Mark messages sent by userId to currentUserId as seen
    const unseenUpdate = await Message.updateMany(
      {
        sender: userId,
        receiver: currentUserId,
        isSeen: false,
      },
      {
        $set: { isSeen: true },
      }
    );

    if (unseenUpdate.modifiedCount > 0) {
      emitToUser(userId, 'messageSeen', {
        senderId: userId,
        seenBy: currentUserId.toString(),
        modifiedCount: unseenUpdate.modifiedCount,
        seenAt: new Date(),
      });
    }

    // Only retrieve messages belonging to the authenticated user and target user
    const messages = await Message.find({
      $or: [
        { sender: currentUserId, receiver: userId },
        { sender: userId, receiver: currentUserId },
      ],
    }).sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      count: messages.length,
      messages,
    });
  } catch (error) {
    next(error);
  }
};
