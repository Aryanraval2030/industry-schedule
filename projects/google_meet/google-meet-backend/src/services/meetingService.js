import mongoose from 'mongoose';
import Meeting from '../models/Meeting.js';
import Participant from '../models/Participant.js';
import { generateMeetingId } from '../utils/generateMeetingId.js';
import { AppError } from '../utils/apiResponse.js';

export const createUniqueMeetingId = async () => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = generateMeetingId();
    const exists = await Meeting.exists({ meetingId: candidate });
    if (!exists) {
      return candidate;
    }
  }
  throw new AppError('Unable to generate a unique meeting ID', 500);
};

export const findMeetingByIdentifier = async (identifier) => {
  if (!identifier) {
    throw new AppError('Meeting ID is required', 400);
  }

  const normalized = String(identifier).trim().toLowerCase();
  const query = mongoose.Types.ObjectId.isValid(identifier)
    ? { $or: [{ _id: identifier }, { meetingId: normalized }] }
    : { meetingId: normalized };

  const meeting = await Meeting.findOne(query);
  if (!meeting) {
    throw new AppError('Meeting not found', 404);
  }

  return meeting;
};

export const isUserHost = (meeting, userId) => {
  const hostId = meeting.host?._id ? meeting.host._id.toString() : meeting.host.toString();
  return hostId === userId.toString();
};

export const getParticipantRecord = async (meetingObjectId, userId) => {
  return Participant.findOne({ meeting: meetingObjectId, user: userId });
};

export const requireParticipantAccess = async (meeting, userId, { activeOnly = false } = {}) => {
  const host = isUserHost(meeting, userId);
  const participant = await getParticipantRecord(meeting._id, userId);

  if (participant && participant.status === 'removed') {
    throw new AppError('You have been removed from this meeting', 403);
  }

  if (activeOnly) {
    if (!participant || participant.status !== 'active') {
      throw new AppError('You are not an active participant in this meeting', 403);
    }
    return participant;
  }

  const inMeetingList = meeting.participants.some((id) => id.toString() === userId.toString());
  if (!host && !participant && !inMeetingList) {
    throw new AppError('Access denied: you are not a participant of this meeting', 403);
  }

  return participant;
};

export const ensureMeetingNotEnded = (meeting) => {
  if (meeting.status === 'ended') {
    throw new AppError('This meeting has already ended', 400);
  }
};

export const markParticipantRemoved = async (meeting, participantId) => {
  const participant = await Participant.findOne({
    _id: participantId,
    meeting: meeting._id
  }).populate('user', 'name email');

  if (!participant) {
    throw new AppError('Participant not found in this meeting', 404);
  }

  if (isUserHost(meeting, participant.user._id)) {
    throw new AppError('Host cannot be removed from their own meeting', 400);
  }

  const previousSocketId = participant.socketId;
  participant.status = 'removed';
  participant.isOnline = false;
  participant.isHandRaised = false;
  participant.handRaisedAt = null;
  participant.isScreenSharing = false;
  participant.socketId = null;
  participant.leftAt = new Date();
  participant.lastSeen = new Date();
  await participant.save();

  await Meeting.findByIdAndUpdate(meeting._id, {
    $pull: { participants: participant.user._id }
  });

  return { participant, previousSocketId };
};
