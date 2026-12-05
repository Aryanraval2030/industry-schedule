import mongoose from 'mongoose';
import Meeting from '../models/Meeting.js';
import Participant from '../models/Participant.js';
import User from '../models/User.js';
import {
  findMeetingByIdentifier,
  isUserHost,
  requireParticipantAccess,
  ensureMeetingNotEnded
} from './meetingService.js';

let ioInstance = null;

export const setIO = (io) => {
  ioInstance = io;
};

export const getIO = () => ioInstance;

export const emitToMeeting = (meetingId, event, payload) => {
  if (!ioInstance || !meetingId) return;
  ioInstance.to(String(meetingId).toLowerCase()).emit(event, payload);
};

export const emitToSocket = (socketId, event, payload) => {
  if (!ioInstance || !socketId) return;
  ioInstance.to(socketId).emit(event, payload);
};

const emitSocketError = (socket, message, ack) => {
  if (typeof ack === 'function') {
    ack({ success: false, message });
  }
  socket.emit('socket-error', { success: false, message });
};

const isSocketInRoom = (io, roomName, targetSocketId) => {
  if (!targetSocketId) return false;
  const room = io.sockets.adapter.rooms.get(roomName);
  return Boolean(room && room.has(targetSocketId));
};

const validateSignalingContext = (io, socket, meetingId, targetSocketId) => {
  if (!meetingId || !targetSocketId) {
    return { valid: false, message: 'meetingId and targetSocketId are required' };
  }
  const roomName = String(meetingId).trim().toLowerCase();
  if (!socket.rooms.has(roomName)) {
    return { valid: false, message: 'You must join the meeting room first' };
  }
  if (!isSocketInRoom(io, roomName, targetSocketId)) {
    return { valid: false, message: 'Target participant is not connected to this room' };
  }
  return { valid: true, roomName };
};

const notifyHostIfOnline = async (meeting, event, payload) => {
  const hostParticipant = await Participant.findOne({
    meeting: meeting._id,
    user: meeting.host,
    status: 'active',
    isOnline: true
  });
  if (hostParticipant?.socketId) {
    emitToSocket(hostParticipant.socketId, event, payload);
  }
};

export const registerSocketHandlers = (io) => {
  setIO(io);

  io.on('connection', async (socket) => {
    socket.data.joinedRooms = new Set();

    try {
      if (mongoose.connection.readyState === 1) {
        await User.findByIdAndUpdate(socket.user._id, {
          isOnline: true,
          lastSeen: new Date()
        });
      }
    } catch {
      // Ignore presence update error if DB is closing
    }

    socket.on('join-room', async (payload = {}, ack) => {
      try {
        const meeting = await findMeetingByIdentifier(payload.meetingId);
        ensureMeetingNotEnded(meeting);

        const participant = await requireParticipantAccess(meeting, socket.user._id, {
          activeOnly: true
        });

        participant.socketId = socket.id;
        participant.isOnline = true;
        participant.lastSeen = new Date();
        await participant.save();

        const roomName = meeting.meetingId;
        await socket.join(roomName);
        socket.data.joinedRooms.add(roomName);

        const activeParticipants = await Participant.find({
          meeting: meeting._id,
          status: 'active'
        }).populate('user', 'name email profilePicture isOnline lastSeen');

        const joinedPayload = {
          meetingId: roomName,
          participantId: participant._id,
          user: {
            _id: socket.user._id,
            name: socket.user.name,
            email: socket.user.email,
            profilePicture: socket.user.profilePicture
          },
          role: participant.role,
          socketId: socket.id,
          isMuted: participant.isMuted,
          isCameraOn: participant.isCameraOn,
          isScreenSharing: participant.isScreenSharing,
          isHandRaised: participant.isHandRaised,
          permissions: participant.permissions
        };

        socket.to(roomName).emit('user-joined', joinedPayload);

        const responseData = {
          meetingId: roomName,
          permissions: meeting.permissions,
          participant,
          participants: activeParticipants
        };

        socket.emit('room-joined', responseData);
        if (typeof ack === 'function') {
          ack({ success: true, data: responseData });
        }
      } catch (error) {
        emitSocketError(socket, error.message || 'Failed to join room', ack);
      }
    });

    socket.on('leave-room', async (payload = {}, ack) => {
      try {
        const meeting = await findMeetingByIdentifier(payload.meetingId);
        const roomName = meeting.meetingId;

        await socket.leave(roomName);
        socket.data.joinedRooms.delete(roomName);

        const participant = await Participant.findOneAndUpdate(
          { meeting: meeting._id, user: socket.user._id },
          {
            socketId: null,
            isOnline: false,
            isScreenSharing: false,
            lastSeen: new Date()
          },
          { new: true }
        );

        socket.to(roomName).emit('user-left', {
          meetingId: roomName,
          userId: socket.user._id,
          participantId: participant?._id || null,
          name: socket.user.name,
          socketId: socket.id,
          reason: 'left-room'
        });

        if (typeof ack === 'function') {
          ack({ success: true, message: 'Left room successfully' });
        }
      } catch (error) {
        emitSocketError(socket, error.message || 'Failed to leave room', ack);
      }
    });

    socket.on('offer', (payload = {}, ack) => {
      const check = validateSignalingContext(io, socket, payload.meetingId, payload.targetSocketId);
      if (!check.valid) {
        return emitSocketError(socket, check.message, ack);
      }
      if (!payload.offer) {
        return emitSocketError(socket, 'SDP offer is required', ack);
      }

      emitToSocket(payload.targetSocketId, 'offer', {
        meetingId: check.roomName,
        fromSocketId: socket.id,
        fromUserId: socket.user._id,
        offer: payload.offer
      });

      if (typeof ack === 'function') ack({ success: true });
    });

    socket.on('answer', (payload = {}, ack) => {
      const check = validateSignalingContext(io, socket, payload.meetingId, payload.targetSocketId);
      if (!check.valid) {
        return emitSocketError(socket, check.message, ack);
      }
      if (!payload.answer) {
        return emitSocketError(socket, 'SDP answer is required', ack);
      }

      emitToSocket(payload.targetSocketId, 'answer', {
        meetingId: check.roomName,
        fromSocketId: socket.id,
        fromUserId: socket.user._id,
        answer: payload.answer
      });

      if (typeof ack === 'function') ack({ success: true });
    });

    socket.on('ice-candidate', (payload = {}, ack) => {
      const check = validateSignalingContext(io, socket, payload.meetingId, payload.targetSocketId);
      if (!check.valid) {
        return emitSocketError(socket, check.message, ack);
      }
      if (!payload.candidate) {
        return emitSocketError(socket, 'ICE candidate is required', ack);
      }

      emitToSocket(payload.targetSocketId, 'ice-candidate', {
        meetingId: check.roomName,
        fromSocketId: socket.id,
        fromUserId: socket.user._id,
        candidate: payload.candidate
      });

      if (typeof ack === 'function') ack({ success: true });
    });

    socket.on('participant-updated', async (payload = {}, ack) => {
      try {
        const meeting = await findMeetingByIdentifier(payload.meetingId);
        ensureMeetingNotEnded(meeting);

        const participant = await requireParticipantAccess(meeting, socket.user._id, {
          activeOnly: true
        });
        const host = isUserHost(meeting, socket.user._id);

        if (payload.isMuted === false && !host && (!meeting.permissions.allowMic || !participant.permissions.allowMic)) {
          return emitSocketError(socket, 'Host has disabled microphone access', ack);
        }
        if (payload.isCameraOn === true && !host && (!meeting.permissions.allowCamera || !participant.permissions.allowCamera)) {
          return emitSocketError(socket, 'Host has disabled camera access', ack);
        }
        if (
          payload.isScreenSharing === true &&
          !host &&
          (!meeting.permissions.allowScreenShare || !participant.permissions.allowScreenShare)
        ) {
          return emitSocketError(socket, 'Host has disabled screen sharing', ack);
        }

        if (typeof payload.isMuted === 'boolean') participant.isMuted = payload.isMuted;
        if (typeof payload.isCameraOn === 'boolean') participant.isCameraOn = payload.isCameraOn;
        if (typeof payload.isScreenSharing === 'boolean') participant.isScreenSharing = payload.isScreenSharing;
        participant.lastSeen = new Date();
        await participant.save();

        const updatedPayload = {
          meetingId: meeting.meetingId,
          participantId: participant._id,
          userId: socket.user._id,
          isMuted: participant.isMuted,
          isCameraOn: participant.isCameraOn,
          isScreenSharing: participant.isScreenSharing,
          isHandRaised: participant.isHandRaised,
          isOnline: participant.isOnline
        };

        io.to(meeting.meetingId).emit('participant-updated', updatedPayload);
        if (typeof ack === 'function') ack({ success: true, data: updatedPayload });
      } catch (error) {
        emitSocketError(socket, error.message || 'Failed to update participant', ack);
      }
    });

    socket.on('hand-raise', async (payload = {}, ack) => {
      try {
        const meeting = await findMeetingByIdentifier(payload.meetingId);
        ensureMeetingNotEnded(meeting);

        const participant = await requireParticipantAccess(meeting, socket.user._id, {
          activeOnly: true
        });

        participant.isHandRaised = true;
        participant.handRaisedAt = new Date();
        participant.lastSeen = new Date();
        await participant.save();

        const eventPayload = {
          meetingId: meeting.meetingId,
          participantId: participant._id,
          userId: socket.user._id,
          name: socket.user.name,
          handRaisedAt: participant.handRaisedAt
        };

        io.to(meeting.meetingId).emit('hand-raise', eventPayload);
        await notifyHostIfOnline(meeting, 'host-hand-raise-notification', eventPayload);

        if (typeof ack === 'function') ack({ success: true, data: eventPayload });
      } catch (error) {
        emitSocketError(socket, error.message || 'Failed to raise hand', ack);
      }
    });

    socket.on('hand-lowered', async (payload = {}, ack) => {
      try {
        const meeting = await findMeetingByIdentifier(payload.meetingId);
        ensureMeetingNotEnded(meeting);

        const requesterParticipant = await requireParticipantAccess(meeting, socket.user._id, {
          activeOnly: true
        });

        const targetUserId = payload.targetUserId || socket.user._id;
        if (targetUserId.toString() !== socket.user._id.toString() && !isUserHost(meeting, socket.user._id)) {
          return emitSocketError(socket, 'Only the host can lower another participant hand', ack);
        }

        const targetParticipant =
          targetUserId.toString() === socket.user._id.toString()
            ? requesterParticipant
            : await Participant.findOne({ meeting: meeting._id, user: targetUserId, status: 'active' });

        if (!targetParticipant) {
          return emitSocketError(socket, 'Target participant not found in meeting', ack);
        }

        targetParticipant.isHandRaised = false;
        targetParticipant.handRaisedAt = null;
        targetParticipant.lastSeen = new Date();
        await targetParticipant.save();

        const eventPayload = {
          meetingId: meeting.meetingId,
          participantId: targetParticipant._id,
          userId: targetParticipant.user,
          loweredBy: socket.user._id
        };

        io.to(meeting.meetingId).emit('hand-lowered', eventPayload);
        if (typeof ack === 'function') ack({ success: true, data: eventPayload });
      } catch (error) {
        emitSocketError(socket, error.message || 'Failed to lower hand', ack);
      }
    });

    socket.on('screen-share-started', async (payload = {}, ack) => {
      try {
        const meeting = await findMeetingByIdentifier(payload.meetingId);
        ensureMeetingNotEnded(meeting);

        const participant = await requireParticipantAccess(meeting, socket.user._id, {
          activeOnly: true
        });
        const host = isUserHost(meeting, socket.user._id);

        if (!host && (!meeting.permissions.allowScreenShare || !participant.permissions.allowScreenShare)) {
          return emitSocketError(socket, 'Host has disabled screen sharing', ack);
        }

        participant.isScreenSharing = true;
        participant.lastSeen = new Date();
        await participant.save();

        const eventPayload = {
          meetingId: meeting.meetingId,
          participantId: participant._id,
          userId: socket.user._id,
          name: socket.user.name,
          socketId: socket.id
        };

        io.to(meeting.meetingId).emit('screen-share-started', eventPayload);
        if (typeof ack === 'function') ack({ success: true, data: eventPayload });
      } catch (error) {
        emitSocketError(socket, error.message || 'Failed to start screen share', ack);
      }
    });

    socket.on('screen-share-stopped', async (payload = {}, ack) => {
      try {
        const meeting = await findMeetingByIdentifier(payload.meetingId);
        const participant = await requireParticipantAccess(meeting, socket.user._id, {
          activeOnly: true
        });

        participant.isScreenSharing = false;
        participant.lastSeen = new Date();
        await participant.save();

        const eventPayload = {
          meetingId: meeting.meetingId,
          participantId: participant._id,
          userId: socket.user._id,
          name: socket.user.name,
          socketId: socket.id
        };

        io.to(meeting.meetingId).emit('screen-share-stopped', eventPayload);
        if (typeof ack === 'function') ack({ success: true, data: eventPayload });
      } catch (error) {
        emitSocketError(socket, error.message || 'Failed to stop screen share', ack);
      }
    });

    socket.on('disconnect', async () => {
      try {
        if (mongoose.connection.readyState !== 1) return;

        const now = new Date();
        await User.findByIdAndUpdate(socket.user._id, {
          isOnline: false,
          lastSeen: now
        });

        const joinedRooms = Array.from(socket.data.joinedRooms || []);
        for (const roomName of joinedRooms) {
          const meeting = await Meeting.findOne({ meetingId: roomName });
          if (!meeting) continue;

          const participant = await Participant.findOneAndUpdate(
            { meeting: meeting._id, user: socket.user._id },
            {
              socketId: null,
              isOnline: false,
              isScreenSharing: false,
              lastSeen: now
            },
            { new: true }
          );

          socket.to(roomName).emit('user-left', {
            meetingId: roomName,
            userId: socket.user._id,
            participantId: participant?._id || null,
            name: socket.user.name,
            socketId: socket.id,
            reason: 'disconnected'
          });
        }
      } catch {
        // Ignore cleanup errors during shutdown
      }
    });
  });
};
