import { asyncHandler } from './authMiddleware.js';
import {
  findMeetingByIdentifier,
  isUserHost,
  requireParticipantAccess
} from '../services/meetingService.js';
import { AppError } from '../utils/apiResponse.js';

export const requireMeetingHost = asyncHandler(async (req, res, next) => {
  const identifier = req.params.meetingId;
  const meeting = await findMeetingByIdentifier(identifier);

  if (!isUserHost(meeting, req.user._id)) {
    throw new AppError('Only the meeting host can perform this action', 403);
  }

  req.meeting = meeting;
  next();
});

export const requireMeetingParticipant = (options = { activeOnly: false }) =>
  asyncHandler(async (req, res, next) => {
    const identifier = req.params.meetingId;
    const meeting = await findMeetingByIdentifier(identifier);
    const participant = await requireParticipantAccess(meeting, req.user._id, options);

    req.meeting = meeting;
    req.participant = participant;
    next();
  });
