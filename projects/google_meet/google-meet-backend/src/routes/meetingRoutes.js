import { Router } from 'express';
import { body } from 'express-validator';
import {
  createMeeting,
  joinMeeting,
  getMeetingDetails,
  getMeetingHistory,
  getActiveMeetings,
  leaveMeeting,
  endMeeting,
  deleteMeeting
} from '../controllers/meetingController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireMeetingHost } from '../middleware/roleMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(protect);

router.post(
  '/',
  [
    body('title').optional().trim().isLength({ min: 1, max: 150 }).withMessage('Title must be 1 to 150 characters'),
    body('status').optional().isIn(['scheduled', 'active']).withMessage('Status must be scheduled or active'),
    body('startTime').optional().isISO8601().withMessage('startTime must be a valid ISO date')
  ],
  validateRequest,
  createMeeting
);

router.get('/active', getActiveMeetings);
router.get('/history', getMeetingHistory);
router.get('/:meetingId', getMeetingDetails);
router.post('/:meetingId/join', joinMeeting);
router.post('/:meetingId/leave', leaveMeeting);
router.put('/:meetingId/end', requireMeetingHost, endMeeting);
router.delete('/:meetingId', requireMeetingHost, deleteMeeting);

export default router;
