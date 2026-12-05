import { Router } from 'express';
import { param } from 'express-validator';
import {
  uploadFile,
  getSharedFiles,
  downloadFile,
  deleteFile
} from '../controllers/fileController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireMeetingParticipant } from '../middleware/roleMiddleware.js';
import { uploadSharedFile } from '../middleware/uploadMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(protect);

router.post(
  '/meeting/:meetingId/upload',
  requireMeetingParticipant({ activeOnly: true }),
  uploadSharedFile.single('file'),
  uploadFile
);

router.get('/meeting/:meetingId', requireMeetingParticipant(), getSharedFiles);

router.get(
  '/:fileId/download',
  [param('fileId').isMongoId().withMessage('Invalid file ID')],
  validateRequest,
  downloadFile
);

router.delete(
  '/:fileId',
  [param('fileId').isMongoId().withMessage('Invalid file ID')],
  validateRequest,
  deleteFile
);

export default router;
