import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  getProfile,
  updateProfile,
  updateProfilePicture,
  getUserById
} from '../controllers/userController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadProfilePicture } from '../middleware/uploadMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(protect);

router.get('/profile', getProfile);

router.put(
  '/profile',
  [
    body('name').optional().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2 to 80 characters'),
    body('email').optional().isEmail().normalizeEmail().withMessage('Please provide a valid email address')
  ],
  validateRequest,
  updateProfile
);

router.put('/profile-picture', uploadProfilePicture.single('profilePicture'), updateProfilePicture);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid user ID')],
  validateRequest,
  getUserById
);

export default router;
