import fs from 'fs';
import Recording from '../models/Recording.js';
import { asyncHandler } from '../middleware/authMiddleware.js';
import { removeFileIfExists, resolveSafeUploadPath } from '../middleware/uploadMiddleware.js';
import {
  ensureMeetingNotEnded,
  findMeetingByIdentifier,
  isUserHost,
  requireParticipantAccess
} from '../services/meetingService.js';
import { emitToMeeting } from '../services/socketService.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';

export const startRecording = asyncHandler(async (req, res) => {
  const meeting = req.meeting;
  ensureMeetingNotEnded(meeting);
  await requireParticipantAccess(meeting, req.user._id, { activeOnly: true });

  const existingActive = await Recording.findOne({
    meeting: meeting._id,
    status: 'recording'
  });

  if (existingActive) {
    throw new AppError('A recording session is already in progress for this meeting', 409);
  }

  const recording = await Recording.create({
    meeting: meeting._id,
    startedBy: req.user._id,
    status: 'recording',
    startedAt: new Date()
  });

  const populatedRecording = await Recording.findById(recording._id).populate(
    'startedBy',
    'name email profilePicture'
  );

  emitToMeeting(meeting.meetingId, 'recording-started', {
    meetingId: meeting.meetingId,
    recording: populatedRecording
  });

  sendSuccess(res, 201, 'Recording session started', {
    recording: populatedRecording
  });
});

export const stopRecording = asyncHandler(async (req, res) => {
  const recording = await Recording.findById(req.params.recordingId);
  if (!recording) {
    throw new AppError('Recording session not found', 404);
  }

  const meeting = await findMeetingByIdentifier(recording.meeting);
  const isStarter = recording.startedBy.toString() === req.user._id.toString();
  const host = isUserHost(meeting, req.user._id);

  if (!isStarter && !host) {
    throw new AppError('Only the recording starter or meeting host can stop this recording', 403);
  }

  if (recording.status !== 'recording') {
    throw new AppError('Recording session is not currently active', 400);
  }

  const now = new Date();
  recording.stoppedAt = now;
  recording.duration = Math.max(0, Math.round((now - recording.startedAt) / 1000));
  recording.status = 'stopped';
  await recording.save();

  emitToMeeting(meeting.meetingId, 'recording-stopped', {
    meetingId: meeting.meetingId,
    recordingId: recording._id,
    stoppedAt: now,
    duration: recording.duration
  });

  sendSuccess(res, 200, 'Recording session stopped', {
    recording
  });
});

export const uploadRecording = asyncHandler(async (req, res) => {
  const recording = await Recording.findById(req.params.recordingId);
  if (!recording) {
    if (req.file) removeFileIfExists('recordings', req.file.filename);
    throw new AppError('Recording session not found', 404);
  }

  if (!req.file) {
    throw new AppError('Recording media file is required', 400);
  }

  const meeting = await findMeetingByIdentifier(recording.meeting);
  const isStarter = recording.startedBy.toString() === req.user._id.toString();
  const host = isUserHost(meeting, req.user._id);

  if (!isStarter && !host) {
    removeFileIfExists('recordings', req.file.filename);
    throw new AppError('Only the recording starter or meeting host can upload this recording', 403);
  }

  if (recording.fileName) {
    removeFileIfExists('recordings', recording.fileName);
  }

  const now = new Date();
  if (!recording.stoppedAt) {
    recording.stoppedAt = now;
    recording.duration = Math.max(0, Math.round((now - recording.startedAt) / 1000));
  }

  recording.originalName = req.file.originalname;
  recording.fileName = req.file.filename;
  recording.mimeType = req.file.mimetype;
  recording.size = req.file.size;
  recording.filePath = req.file.filename;
  recording.status = 'uploaded';
  await recording.save();

  const populatedRecording = await Recording.findById(recording._id).populate(
    'startedBy',
    'name email profilePicture'
  );

  sendSuccess(res, 200, 'Recording uploaded successfully', {
    recording: populatedRecording
  });
});

export const getRecordingDetails = asyncHandler(async (req, res) => {
  const recording = await Recording.findById(req.params.recordingId)
    .populate('startedBy', 'name email profilePicture')
    .populate('meeting', 'meetingId title status');

  if (!recording) {
    throw new AppError('Recording not found', 404);
  }

  const meeting = await findMeetingByIdentifier(recording.meeting._id);
  await requireParticipantAccess(meeting, req.user._id, { activeOnly: false });

  sendSuccess(res, 200, 'Recording details fetched successfully', {
    recording
  });
});

export const getMeetingRecordings = asyncHandler(async (req, res) => {
  const meeting = req.meeting;

  const recordings = await Recording.find({ meeting: meeting._id })
    .populate('startedBy', 'name email profilePicture')
    .sort({ createdAt: -1 });

  sendSuccess(res, 200, 'Meeting recordings fetched successfully', {
    count: recordings.length,
    recordings
  });
});

export const downloadRecording = asyncHandler(async (req, res) => {
  const recording = await Recording.findById(req.params.recordingId);
  if (!recording) {
    throw new AppError('Recording not found', 404);
  }

  const meeting = await findMeetingByIdentifier(recording.meeting);
  await requireParticipantAccess(meeting, req.user._id, { activeOnly: false });

  if (!recording.fileName) {
    throw new AppError('No uploaded media file exists for this recording session', 404);
  }

  const safePath = resolveSafeUploadPath('recordings', recording.fileName);
  if (!fs.existsSync(safePath)) {
    throw new AppError('Recording file does not exist on storage', 404);
  }

  return res.download(safePath, recording.originalName || recording.fileName);
});

export const deleteRecording = asyncHandler(async (req, res) => {
  const recording = await Recording.findById(req.params.recordingId);
  if (!recording) {
    throw new AppError('Recording not found', 404);
  }

  const meeting = await findMeetingByIdentifier(recording.meeting);
  const isStarter = recording.startedBy.toString() === req.user._id.toString();
  const host = isUserHost(meeting, req.user._id);

  if (!isStarter && !host) {
    throw new AppError('Only the recording starter or meeting host can delete this recording', 403);
  }

  removeFileIfExists('recordings', recording.fileName);
  await Recording.findByIdAndDelete(recording._id);

  sendSuccess(res, 200, 'Recording deleted successfully', {});
});
