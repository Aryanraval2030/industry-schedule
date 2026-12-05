import fs from 'fs';
import File from '../models/File.js';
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

export const uploadFile = asyncHandler(async (req, res) => {
  const meeting = req.meeting;

  if (!req.file) {
    throw new AppError('File is required', 400);
  }

  try {
    ensureMeetingNotEnded(meeting);
    await requireParticipantAccess(meeting, req.user._id, { activeOnly: true });
  } catch (error) {
    removeFileIfExists('files', req.file.filename);
    throw error;
  }

  const fileDoc = await File.create({
    meeting: meeting._id,
    uploadedBy: req.user._id,
    originalName: req.file.originalname,
    fileName: req.file.filename,
    mimeType: req.file.mimetype,
    size: req.file.size,
    filePath: req.file.filename,
    sharedWith: meeting.participants
  });

  const populatedFile = await File.findById(fileDoc._id).populate(
    'uploadedBy',
    'name email profilePicture'
  );

  emitToMeeting(meeting.meetingId, 'file-shared', {
    meetingId: meeting.meetingId,
    file: populatedFile
  });

  sendSuccess(res, 201, 'File uploaded and shared successfully', {
    file: populatedFile
  });
});

export const getSharedFiles = asyncHandler(async (req, res) => {
  const meeting = req.meeting;

  const files = await File.find({ meeting: meeting._id })
    .populate('uploadedBy', 'name email profilePicture')
    .sort({ createdAt: -1 });

  sendSuccess(res, 200, 'Shared files fetched successfully', {
    count: files.length,
    files
  });
});

export const downloadFile = asyncHandler(async (req, res) => {
  const fileDoc = await File.findById(req.params.fileId);
  if (!fileDoc) {
    throw new AppError('File not found', 404);
  }

  const meeting = await findMeetingByIdentifier(fileDoc.meeting);
  await requireParticipantAccess(meeting, req.user._id, { activeOnly: false });

  const safePath = resolveSafeUploadPath('files', fileDoc.fileName);
  if (!fs.existsSync(safePath)) {
    throw new AppError('File does not exist on storage', 404);
  }

  return res.download(safePath, fileDoc.originalName);
});

export const deleteFile = asyncHandler(async (req, res) => {
  const fileDoc = await File.findById(req.params.fileId);
  if (!fileDoc) {
    throw new AppError('File not found', 404);
  }

  const meeting = await findMeetingByIdentifier(fileDoc.meeting);
  const isUploader = fileDoc.uploadedBy.toString() === req.user._id.toString();
  const host = isUserHost(meeting, req.user._id);

  if (!isUploader && !host) {
    throw new AppError('Only the uploader or meeting host can delete this file', 403);
  }

  removeFileIfExists('files', fileDoc.fileName);
  await File.findByIdAndDelete(fileDoc._id);

  sendSuccess(res, 200, 'Shared file deleted successfully', {});
});
