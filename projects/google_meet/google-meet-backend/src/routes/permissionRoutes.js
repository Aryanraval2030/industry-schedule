import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  getMeetingPermissions,
  updateMeetingPermissions,
  muteAllParticipants,
  controlParticipant,
  removeParticipantByHost
} from '../controllers/permissionController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireMeetingHost, requireMeetingParticipant } from '../middleware/roleMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(protect);

router.get('/meeting/:meetingId', requireMeetingParticipant(), getMeetingPermissions);

router.patch(
  '/meeting/:meetingId',
  requireMeetingHost,
  [
    body('allowMic').optional().isBoolean().withMessage('allowMic must be a boolean'),
    body('allowCamera').optional().isBoolean().withMessage('allowCamera must be a boolean'),
    body('allowScreenShare').optional().isBoolean().withMessage('allowScreenShare must be a boolean')
  ],
  validateRequest,
  updateMeetingPermissions
);

router.patch('/meeting/:meetingId/mute-all', requireMeetingHost, muteAllParticipants);

router.patch(
  '/meeting/:meetingId/participant/:participantId',
  requireMeetingHost,
  [
    param('participantId').isMongoId().withMessage('Invalid participant ID'),
    body('allowMic').optional().isBoolean().withMessage('allowMic must be a boolean'),
    body('allowCamera').optional().isBoolean().withMessage('allowCamera must be a boolean'),
    body('allowScreenShare').optional().isBoolean().withMessage('allowScreenShare must be a boolean'),
    body('isMuted').optional().isBoolean().withMessage('isMuted must be a boolean'),
    body('isCameraOn').optional().isBoolean().withMessage('isCameraOn must be a boolean'),
    body('isScreenSharing').optional().isBoolean().withMessage('isScreenSharing must be a boolean')
  ],
  validateRequest,
  controlParticipant
);

router.delete(
  '/meeting/:meetingId/participant/:participantId',
  requireMeetingHost,
  [param('participantId').isMongoId().withMessage('Invalid participant ID')],
  validateRequest,
  removeParticipantByHost
);

export default router;
