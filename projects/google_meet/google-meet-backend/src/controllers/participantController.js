import Participant from '../models/Participant.js';
import User from '../models/User.js';
import { asyncHandler } from '../middleware/authMiddleware.js';
import {
  ensureMeetingNotEnded,
  findMeetingByIdentifier,
  isUserHost,
  markParticipantRemoved,
  requireParticipantAccess
} from '../services/meetingService.js';
import { emitToMeeting, emitToSocket } from '../services/socketService.js';
import { joinUserToMeeting } from './meetingController.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';

export const getAllParticipants = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  const query = { meeting: meeting._id };
  if (req.query.status) {
    query.status = req.query.status;
  }

  const participants = await Participant.find(query)
    .populate('user', 'name email profilePicture isOnline lastSeen')
    .sort({ joinedAt: 1 });

  sendSuccess(res, 200, 'Participants fetched successfully', {
    count: participants.length,
    participants
  });
});

export const getParticipantDetails = asyncHandler(async (req, res) => {
  const participant = await Participant.findById(req.params.participantId)
    .populate('user', 'name email profilePicture isOnline lastSeen')
    .populate('meeting', 'meetingId title status host');

  if (!participant) {
    throw new AppError('Participant not found', 404);
  }

  const meeting = await findMeetingByIdentifier(participant.meeting._id);
  await requireParticipantAccess(meeting, req.user._id, { activeOnly: false });

  sendSuccess(res, 200, 'Participant details fetched successfully', {
    participant
  });
});

export const joinParticipant = asyncHandler(async (req, res) => {
  const meeting = await findMeetingByIdentifier(req.params.meetingId);
  const participant = await joinUserToMeeting(meeting, req.user._id);

  sendSuccess(res, 200, 'Participant joined meeting successfully', {
    participant
  });
});

export const removeParticipant = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  const { participant: targetParticipant, previousSocketId } = await markParticipantRemoved(
    meeting,
    req.params.participantId
  );

  if (previousSocketId) {
    emitToSocket(previousSocketId, 'participant-removed', {
      meetingId: meeting.meetingId,
      removedBy: req.user._id
    });
  }

  emitToMeeting(meeting.meetingId, 'user-left', {
    meetingId: meeting.meetingId,
    userId: targetParticipant.user._id,
    participantId: targetParticipant._id,
    name: targetParticipant.user.name,
    reason: 'removed-by-host'
  });

  sendSuccess(res, 200, 'Participant removed successfully', {
    participant: targetParticipant
  });
});

export const updateParticipantStatus = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  ensureMeetingNotEnded(meeting);

  const participant = await requireParticipantAccess(meeting, req.user._id, { activeOnly: true });
  const host = isUserHost(meeting, req.user._id);
  const { isMuted, isCameraOn, isScreenSharing, isOnline } = req.body;

  if (isMuted === false && !host && (!meeting.permissions.allowMic || !participant.permissions.allowMic)) {
    throw new AppError('Microphone access is currently disabled by the host', 403);
  }
  if (isCameraOn === true && !host && (!meeting.permissions.allowCamera || !participant.permissions.allowCamera)) {
    throw new AppError('Camera access is currently disabled by the host', 403);
  }
  if (
    isScreenSharing === true &&
    !host &&
    (!meeting.permissions.allowScreenShare || !participant.permissions.allowScreenShare)
  ) {
    throw new AppError('Screen sharing is currently disabled by the host', 403);
  }

  if (typeof isMuted === 'boolean') participant.isMuted = isMuted;
  if (typeof isCameraOn === 'boolean') participant.isCameraOn = isCameraOn;
  if (typeof isScreenSharing === 'boolean') participant.isScreenSharing = isScreenSharing;
  if (typeof isOnline === 'boolean') participant.isOnline = isOnline;
  participant.lastSeen = new Date();
  await participant.save();

  emitToMeeting(meeting.meetingId, 'participant-updated', {
    meetingId: meeting.meetingId,
    participantId: participant._id,
    userId: req.user._id,
    isMuted: participant.isMuted,
    isCameraOn: participant.isCameraOn,
    isScreenSharing: participant.isScreenSharing,
    isOnline: participant.isOnline
  });

  sendSuccess(res, 200, 'Participant status updated successfully', {
    participant
  });
});

export const toggleMuteParticipant = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  ensureMeetingNotEnded(meeting);

  const targetParticipant = await Participant.findOne({
    _id: req.params.participantId,
    meeting: meeting._id,
    status: 'active'
  });

  if (!targetParticipant) {
    throw new AppError('Active participant not found in this meeting', 404);
  }

  const host = isUserHost(meeting, req.user._id);
  const isSelf = targetParticipant.user.toString() === req.user._id.toString();

  if (!host && !isSelf) {
    throw new AppError('Only the host or the participant themselves can change mute state', 403);
  }

  const nextMuted = typeof req.body.isMuted === 'boolean' ? req.body.isMuted : !targetParticipant.isMuted;

  if (nextMuted === false && !host && (!meeting.permissions.allowMic || !targetParticipant.permissions.allowMic)) {
    throw new AppError('Microphone access is disabled by the host', 403);
  }

  targetParticipant.isMuted = nextMuted;
  targetParticipant.lastSeen = new Date();
  await targetParticipant.save();

  emitToMeeting(meeting.meetingId, 'participant-updated', {
    meetingId: meeting.meetingId,
    participantId: targetParticipant._id,
    userId: targetParticipant.user,
    isMuted: targetParticipant.isMuted,
    isCameraOn: targetParticipant.isCameraOn,
    isScreenSharing: targetParticipant.isScreenSharing
  });

  sendSuccess(res, 200, `Participant ${nextMuted ? 'muted' : 'unmuted'} successfully`, {
    participant: targetParticipant
  });
});

export const toggleCameraParticipant = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  ensureMeetingNotEnded(meeting);

  const targetParticipant = await Participant.findOne({
    _id: req.params.participantId,
    meeting: meeting._id,
    status: 'active'
  });

  if (!targetParticipant) {
    throw new AppError('Active participant not found in this meeting', 404);
  }

  const host = isUserHost(meeting, req.user._id);
  const isSelf = targetParticipant.user.toString() === req.user._id.toString();

  if (!host && !isSelf) {
    throw new AppError('Only the host or the participant themselves can change camera state', 403);
  }

  const nextCamera =
    typeof req.body.isCameraOn === 'boolean' ? req.body.isCameraOn : !targetParticipant.isCameraOn;

  if (nextCamera === true && !host && (!meeting.permissions.allowCamera || !targetParticipant.permissions.allowCamera)) {
    throw new AppError('Camera access is disabled by the host', 403);
  }

  targetParticipant.isCameraOn = nextCamera;
  targetParticipant.lastSeen = new Date();
  await targetParticipant.save();

  emitToMeeting(meeting.meetingId, 'participant-updated', {
    meetingId: meeting.meetingId,
    participantId: targetParticipant._id,
    userId: targetParticipant.user,
    isMuted: targetParticipant.isMuted,
    isCameraOn: targetParticipant.isCameraOn,
    isScreenSharing: targetParticipant.isScreenSharing
  });

  sendSuccess(res, 200, `Participant camera turned ${nextCamera ? 'on' : 'off'} successfully`, {
    participant: targetParticipant
  });
});

export const updateLastSeen = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  const participant = await requireParticipantAccess(meeting, req.user._id, { activeOnly: false });

  const now = new Date();
  const isOnline = typeof req.body.isOnline === 'boolean' ? req.body.isOnline : true;

  await User.findByIdAndUpdate(req.user._id, { isOnline, lastSeen: now });

  if (participant) {
    participant.isOnline = isOnline;
    participant.lastSeen = now;
    await participant.save();
  }

  sendSuccess(res, 200, 'Presence and last seen updated successfully', {
    isOnline,
    lastSeen: now,
    participant
  });
});

export const raiseHand = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  ensureMeetingNotEnded(meeting);

  const participant = await requireParticipantAccess(meeting, req.user._id, { activeOnly: true });
  participant.isHandRaised = true;
  participant.handRaisedAt = new Date();
  participant.lastSeen = new Date();
  await participant.save();

  const payload = {
    meetingId: meeting.meetingId,
    participantId: participant._id,
    userId: req.user._id,
    name: req.user.name,
    handRaisedAt: participant.handRaisedAt
  };

  emitToMeeting(meeting.meetingId, 'hand-raise', payload);

  const hostParticipant = await Participant.findOne({
    meeting: meeting._id,
    user: meeting.host,
    status: 'active',
    isOnline: true
  });
  if (hostParticipant?.socketId) {
    emitToSocket(hostParticipant.socketId, 'host-hand-raise-notification', payload);
  }

  sendSuccess(res, 200, 'Hand raised successfully', {
    participant
  });
});

export const lowerHand = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  ensureMeetingNotEnded(meeting);

  const host = isUserHost(meeting, req.user._id);
  const targetUserId = req.body.userId || req.user._id;

  if (targetUserId.toString() !== req.user._id.toString() && !host) {
    throw new AppError('Only the host can lower another participant hand', 403);
  }

  const targetParticipant = await Participant.findOne({
    meeting: meeting._id,
    user: targetUserId,
    status: 'active'
  });

  if (!targetParticipant) {
    throw new AppError('Active participant not found in this meeting', 404);
  }

  targetParticipant.isHandRaised = false;
  targetParticipant.handRaisedAt = null;
  targetParticipant.lastSeen = new Date();
  await targetParticipant.save();

  emitToMeeting(meeting.meetingId, 'hand-lowered', {
    meetingId: meeting.meetingId,
    participantId: targetParticipant._id,
    userId: targetParticipant.user,
    loweredBy: req.user._id
  });

  sendSuccess(res, 200, 'Hand lowered successfully', {
    participant: targetParticipant
  });
});

export const getRaisedHands = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  const participants = await Participant.find({
    meeting: meeting._id,
    status: 'active',
    isHandRaised: true
  })
    .populate('user', 'name email profilePicture')
    .sort({ handRaisedAt: 1 });

  sendSuccess(res, 200, 'Raised hands fetched successfully', {
    count: participants.length,
    participants
  });
});
