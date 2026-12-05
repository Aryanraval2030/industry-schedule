import { Router } from 'express';
import { param } from 'express-validator';
import {
  startRecording,
  stopRecording,
  uploadRecording,
  getRecordingDetails,
  getMeetingRecordings,
  downloadRecording,
  deleteRecording
} from '../controllers/recordingController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireMeetingParticipant } from '../middleware/roleMiddleware.js';
import { uploadRecordingFile } from '../middleware/uploadMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(protect);

router.post(
  '/meeting/:meetingId/start',
  requireMeetingParticipant({ activeOnly: true }),
  startRecording
);

router.get('/meeting/:meetingId', requireMeetingParticipant(), getMeetingRecordings);

router.post(
  '/:recordingId/stop',
  [param('recordingId').isMongoId().withMessage('Invalid recording ID')],
  validateRequest,
  stopRecording
);

router.post(
  '/:recordingId/upload',
  [param('recordingId').isMongoId().withMessage('Invalid recording ID')],
  validateRequest,
  uploadRecordingFile.single('recording'),
  uploadRecording
);

router.get(
  '/:recordingId',
  [param('recordingId').isMongoId().withMessage('Invalid recording ID')],
  validateRequest,
  getRecordingDetails
);

router.get(
  '/:recordingId/download',
  [param('recordingId').isMongoId().withMessage('Invalid recording ID')],
  validateRequest,
  downloadRecording
);

router.delete(
  '/:recordingId',
  [param('recordingId').isMongoId().withMessage('Invalid recording ID')],
  validateRequest,
  deleteRecording
);

export default router;
