import express from 'express';
import { sendMessage, getMessages } from '../controllers/messageController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.post('/send/:receiverId', sendMessage);
router.get('/:userId', getMessages);

export default router;
