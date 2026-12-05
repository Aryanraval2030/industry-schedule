import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  getAllParticipants,
  getParticipantDetails,
  joinParticipant,
  removeParticipant,
  updateParticipantStatus,
  toggleMuteParticipant,
  toggleCameraParticipant,
  updateLastSeen,
  raiseHand,
  lowerHand,
  getRaisedHands
} from '../controllers/participantController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireMeetingHost, requireMeetingParticipant } from '../middleware/roleMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(protect);

router.get('/meeting/:meetingId', requireMeetingParticipant(), getAllParticipants);

router.get(
  '/meeting/:meetingId/raised-hands',
  requireMeetingParticipant({ activeOnly: true }),
  getRaisedHands
);

router.post('/meeting/:meetingId/join', joinParticipant);

router.patch(
  '/meeting/:meetingId/status',
  requireMeetingParticipant({ activeOnly: true }),
  [
    body('isMuted').optional().isBoolean().withMessage('isMuted must be a boolean'),
    body('isCameraOn').optional().isBoolean().withMessage('isCameraOn must be a boolean'),
    body('isScreenSharing').optional().isBoolean().withMessage('isScreenSharing must be a boolean'),
    body('isOnline').optional().isBoolean().withMessage('isOnline must be a boolean')
  ],
  validateRequest,
  updateParticipantStatus
);

router.patch(
  '/meeting/:meetingId/last-seen',
  requireMeetingParticipant(),
  [body('isOnline').optional().isBoolean().withMessage('isOnline must be a boolean')],
  validateRequest,
  updateLastSeen
);

router.post(
  '/meeting/:meetingId/hand-raise',
  requireMeetingParticipant({ activeOnly: true }),
  raiseHand
);

router.post(
  '/meeting/:meetingId/hand-lower',
  requireMeetingParticipant({ activeOnly: true }),
  [body('userId').optional().isMongoId().withMessage('userId must be a valid Mongo ID')],
  validateRequest,
  lowerHand
);

router.patch(
  '/meeting/:meetingId/:participantId/mute',
  requireMeetingParticipant({ activeOnly: true }),
  [
    param('participantId').isMongoId().withMessage('Invalid participant ID'),
    body('isMuted').optional().isBoolean().withMessage('isMuted must be a boolean')
  ],
  validateRequest,
  toggleMuteParticipant
);

router.patch(
  '/meeting/:meetingId/:participantId/camera',
  requireMeetingParticipant({ activeOnly: true }),
  [
    param('participantId').isMongoId().withMessage('Invalid participant ID'),
    body('isCameraOn').optional().isBoolean().withMessage('isCameraOn must be a boolean')
  ],
  validateRequest,
  toggleCameraParticipant
);

router.delete(
  '/meeting/:meetingId/:participantId',
  requireMeetingHost,
  [param('participantId').isMongoId().withMessage('Invalid participant ID')],
  validateRequest,
  removeParticipant
);

router.get(
  '/:participantId',
  [param('participantId').isMongoId().withMessage('Invalid participant ID')],
  validateRequest,
  getParticipantDetails
);

export default router;
