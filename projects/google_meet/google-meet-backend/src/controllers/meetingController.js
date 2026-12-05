import Meeting from '../models/Meeting.js';
import Participant from '../models/Participant.js';
import File from '../models/File.js';
import Recording from '../models/Recording.js';
import { asyncHandler } from '../middleware/authMiddleware.js';
import { removeFileIfExists } from '../middleware/uploadMiddleware.js';
import {
  createUniqueMeetingId,
  ensureMeetingNotEnded,
  findMeetingByIdentifier,
  isUserHost,
  requireParticipantAccess
} from '../services/meetingService.js';
import { emitToMeeting } from '../services/socketService.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';

export const joinUserToMeeting = async (meeting, userId) => {
  ensureMeetingNotEnded(meeting);

  const host = isUserHost(meeting, userId);
  let participant = await Participant.findOne({
    meeting: meeting._id,
    user: userId
  });

  if (participant && participant.status === 'removed') {
    throw new AppError('You have been removed from this meeting by the host', 403);
  }

  if (!participant) {
    participant = await Participant.create({
      meeting: meeting._id,
      user: userId,
      role: host ? 'host' : 'participant',
      status: 'active',
      isOnline: true,
      lastSeen: new Date(),
      joinedAt: new Date(),
      permissions: { ...meeting.permissions }
    });
  } else {
    participant.status = 'active';
    participant.isOnline = true;
    participant.leftAt = null;
    participant.lastSeen = new Date();
    participant.role = host ? 'host' : participant.role;
    await participant.save();
  }

  await Meeting.findByIdAndUpdate(meeting._id, {
    $addToSet: { participants: userId }
  });

  return participant.populate('user', 'name email profilePicture isOnline lastSeen');
};

export const createMeeting = asyncHandler(async (req, res) => {
  const { title, startTime, status } = req.body;
  const meetingId = await createUniqueMeetingId();

  const meeting = await Meeting.create({
    meetingId,
    title: title || 'Instant Meeting',
    host: req.user._id,
    participants: [req.user._id],
    startTime: startTime ? new Date(startTime) : new Date(),
    status: status === 'scheduled' ? 'scheduled' : 'active'
  });

  await Participant.create({
    meeting: meeting._id,
    user: req.user._id,
    role: 'host',
    status: 'active',
    isOnline: true,
    lastSeen: new Date()
  });

  const populatedMeeting = await Meeting.findById(meeting._id)
    .populate('host', 'name email profilePicture')
    .populate('participants', 'name email profilePicture isOnline lastSeen');

  sendSuccess(res, 201, 'Meeting created successfully', {
    meeting: populatedMeeting
  });
});

export const joinMeeting = asyncHandler(async (req, res) => {
  const meeting = await findMeetingByIdentifier(req.params.meetingId);
  const participant = await joinUserToMeeting(meeting, req.user._id);

  const updatedMeeting = await Meeting.findById(meeting._id)
    .populate('host', 'name email profilePicture')
    .populate('participants', 'name email profilePicture isOnline lastSeen');

  sendSuccess(res, 200, 'Joined meeting successfully', {
    meeting: updatedMeeting,
    participant
  });
});

export const getMeetingDetails = asyncHandler(async (req, res) => {
  const meeting = await findMeetingByIdentifier(req.params.meetingId);
  await requireParticipantAccess(meeting, req.user._id, { activeOnly: false });

  const populatedMeeting = await Meeting.findById(meeting._id)
    .populate('host', 'name email profilePicture')
    .populate('participants', 'name email profilePicture isOnline lastSeen');

  const activeParticipants = await Participant.find({
    meeting: meeting._id,
    status: 'active'
  }).populate('user', 'name email profilePicture isOnline lastSeen');

  sendSuccess(res, 200, 'Meeting details fetched successfully', {
    meeting: populatedMeeting,
    activeParticipants
  });
});

export const getMeetingHistory = asyncHandler(async (req, res) => {
  const meetings = await Meeting.find({
    $or: [{ host: req.user._id }, { participants: req.user._id }]
  })
    .populate('host', 'name email profilePicture')
    .populate('participants', 'name email profilePicture')
    .sort({ createdAt: -1 });

  sendSuccess(res, 200, 'Meeting history fetched successfully', {
    count: meetings.length,
    meetings
  });
});

export const getActiveMeetings = asyncHandler(async (req, res) => {
  const meetings = await Meeting.find({
    status: 'active',
    $or: [{ host: req.user._id }, { participants: req.user._id }]
  })
    .populate('host', 'name email profilePicture')
    .populate('participants', 'name email profilePicture isOnline lastSeen')
    .sort({ startTime: -1 });

  sendSuccess(res, 200, 'Active meetings fetched successfully', {
    count: meetings.length,
    meetings
  });
});

export const leaveMeeting = asyncHandler(async (req, res) => {
  const meeting = await findMeetingByIdentifier(req.params.meetingId);
  const participant = await Participant.findOne({
    meeting: meeting._id,
    user: req.user._id
  });

  if (!participant || participant.status !== 'active') {
    throw new AppError('You are not an active participant in this meeting', 400);
  }

  participant.status = 'left';
  participant.isOnline = false;
  participant.isHandRaised = false;
  participant.handRaisedAt = null;
  participant.isScreenSharing = false;
  participant.socketId = null;
  participant.leftAt = new Date();
  participant.lastSeen = new Date();
  await participant.save();

  emitToMeeting(meeting.meetingId, 'user-left', {
    meetingId: meeting.meetingId,
    userId: req.user._id,
    participantId: participant._id,
    name: req.user.name,
    reason: 'left-meeting'
  });

  sendSuccess(res, 200, 'Left meeting successfully', {
    participant
  });
});

export const endMeeting = asyncHandler(async (req, res) => {
  const meeting = req.meeting;

  if (meeting.status === 'ended') {
    throw new AppError('Meeting has already ended', 400);
  }

  const now = new Date();
  meeting.status = 'ended';
  meeting.endTime = now;
  await meeting.save();

  await Participant.updateMany(
    { meeting: meeting._id, status: 'active' },
    {
      status: 'left',
      isOnline: false,
      isHandRaised: false,
      handRaisedAt: null,
      isScreenSharing: false,
      socketId: null,
      leftAt: now,
      lastSeen: now
    }
  );

  const activeRecordings = await Recording.find({
    meeting: meeting._id,
    status: 'recording'
  });

  for (const recording of activeRecordings) {
    recording.status = 'stopped';
    recording.stoppedAt = now;
    recording.duration = Math.max(0, Math.round((now - recording.startedAt) / 1000));
    await recording.save();
  }

  emitToMeeting(meeting.meetingId, 'meeting-ended', {
    meetingId: meeting.meetingId,
    endedBy: req.user._id,
    endTime: now
  });

  sendSuccess(res, 200, 'Meeting ended successfully', {
    meeting
  });
});

export const deleteMeeting = asyncHandler(async (req, res) => {
  const meeting = req.meeting;

  const files = await File.find({ meeting: meeting._id });
  for (const file of files) {
    removeFileIfExists('files', file.fileName);
  }

  const recordings = await Recording.find({ meeting: meeting._id });
  for (const recording of recordings) {
    removeFileIfExists('recordings', recording.fileName);
  }

  await Promise.all([
    File.deleteMany({ meeting: meeting._id }),
    Recording.deleteMany({ meeting: meeting._id }),
    Participant.deleteMany({ meeting: meeting._id }),
    Meeting.findByIdAndDelete(meeting._id)
  ]);

  emitToMeeting(meeting.meetingId, 'meeting-ended', {
    meetingId: meeting.meetingId,
    endedBy: req.user._id,
    reason: 'meeting-deleted'
  });

  sendSuccess(res, 200, 'Meeting deleted successfully', {});
});
