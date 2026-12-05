import Participant from '../models/Participant.js';
import { asyncHandler } from '../middleware/authMiddleware.js';
import {
  ensureMeetingNotEnded,
  isUserHost,
  markParticipantRemoved
} from '../services/meetingService.js';
import { emitToMeeting, emitToSocket } from '../services/socketService.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';

export const getMeetingPermissions = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  const participants = await Participant.find({
    meeting: meeting._id,
    status: 'active'
  })
    .select('user role permissions isMuted isCameraOn isScreenSharing')
    .populate('user', 'name email');

  sendSuccess(res, 200, 'Meeting permissions fetched successfully', {
    meetingPermissions: meeting.permissions,
    participants
  });
});

export const updateMeetingPermissions = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  ensureMeetingNotEnded(meeting);

  const { allowMic, allowCamera, allowScreenShare } = req.body;

  if (typeof allowMic === 'boolean') meeting.permissions.allowMic = allowMic;
  if (typeof allowCamera === 'boolean') meeting.permissions.allowCamera = allowCamera;
  if (typeof allowScreenShare === 'boolean') meeting.permissions.allowScreenShare = allowScreenShare;
  await meeting.save();

  const participantUpdates = {};
  if (allowMic === false) {
    participantUpdates.isMuted = true;
    participantUpdates['permissions.allowMic'] = false;
  } else if (allowMic === true) {
    participantUpdates['permissions.allowMic'] = true;
  }

  if (allowCamera === false) {
    participantUpdates.isCameraOn = false;
    participantUpdates['permissions.allowCamera'] = false;
  } else if (allowCamera === true) {
    participantUpdates['permissions.allowCamera'] = true;
  }

  if (allowScreenShare === false) {
    participantUpdates.isScreenSharing = false;
    participantUpdates['permissions.allowScreenShare'] = false;
  } else if (allowScreenShare === true) {
    participantUpdates['permissions.allowScreenShare'] = true;
  }

  if (Object.keys(participantUpdates).length > 0) {
    await Participant.updateMany(
      { meeting: meeting._id, status: 'active', user: { $ne: meeting.host } },
      { $set: participantUpdates }
    );
  }

  emitToMeeting(meeting.meetingId, 'permissions-updated', {
    meetingId: meeting.meetingId,
    permissions: meeting.permissions,
    updatedBy: req.user._id
  });

  sendSuccess(res, 200, 'Meeting permissions updated successfully', {
    permissions: meeting.permissions
  });
});

export const muteAllParticipants = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  ensureMeetingNotEnded(meeting);

  const result = await Participant.updateMany(
    { meeting: meeting._id, status: 'active', user: { $ne: meeting.host } },
    { $set: { isMuted: true } }
  );

  emitToMeeting(meeting.meetingId, 'all-participants-muted', {
    meetingId: meeting.meetingId,
    mutedBy: req.user._id
  });

  sendSuccess(res, 200, 'All participants muted successfully', {
    modifiedCount: result.modifiedCount
  });
});

export const controlParticipant = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  ensureMeetingNotEnded(meeting);

  const participant = await Participant.findOne({
    _id: req.params.participantId,
    meeting: meeting._id,
    status: 'active'
  });

  if (!participant) {
    throw new AppError('Active participant not found in this meeting', 404);
  }

  if (isUserHost(meeting, participant.user)) {
    throw new AppError('Cannot restrict host permissions', 400);
  }

  const { allowMic, allowCamera, allowScreenShare, isMuted, isCameraOn, isScreenSharing } = req.body;

  if (typeof allowMic === 'boolean') {
    participant.permissions.allowMic = allowMic;
    if (!allowMic) participant.isMuted = true;
  }
  if (typeof allowCamera === 'boolean') {
    participant.permissions.allowCamera = allowCamera;
    if (!allowCamera) participant.isCameraOn = false;
  }
  if (typeof allowScreenShare === 'boolean') {
    participant.permissions.allowScreenShare = allowScreenShare;
    if (!allowScreenShare) participant.isScreenSharing = false;
  }

  if (typeof isMuted === 'boolean') participant.isMuted = isMuted;
  if (typeof isCameraOn === 'boolean') participant.isCameraOn = isCameraOn;
  if (typeof isScreenSharing === 'boolean') participant.isScreenSharing = isScreenSharing;
  participant.lastSeen = new Date();
  await participant.save();

  emitToMeeting(meeting.meetingId, 'participant-updated', {
    meetingId: meeting.meetingId,
    participantId: participant._id,
    userId: participant.user,
    isMuted: participant.isMuted,
    isCameraOn: participant.isCameraOn,
    isScreenSharing: participant.isScreenSharing,
    permissions: participant.permissions
  });

  if (participant.socketId) {
    emitToSocket(participant.socketId, 'permissions-updated', {
      meetingId: meeting.meetingId,
      permissions: participant.permissions
    });
  }

  sendSuccess(res, 200, 'Participant permissions and state updated successfully', {
    participant
  });
});

export const removeParticipantByHost = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  const { participant, previousSocketId } = await markParticipantRemoved(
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
    userId: participant.user._id,
    participantId: participant._id,
    name: participant.user.name,
    reason: 'removed-by-host'
  });

  sendSuccess(res, 200, 'Participant removed by host successfully', {
    participant
  });
});
