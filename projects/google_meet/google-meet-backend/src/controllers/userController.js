import path from 'path';
import User from '../models/User.js';
import { asyncHandler } from '../middleware/authMiddleware.js';
import { removeFileIfExists } from '../middleware/uploadMiddleware.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';

export const getProfile = asyncHandler(async (req, res) => {
  sendSuccess(res, 200, 'User profile fetched successfully', {
    user: req.user
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, email } = req.body;
  const user = await User.findById(req.user._id);

  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (email && email.toLowerCase() !== user.email) {
    const emailTaken = await User.exists({
      email: email.toLowerCase(),
      _id: { $ne: user._id }
    });
    if (emailTaken) {
      throw new AppError('Email is already in use by another account', 409);
    }
    user.email = email.toLowerCase();
  }

  if (name) {
    user.name = name;
  }

  await user.save();

  sendSuccess(res, 200, 'Profile updated successfully', {
    user
  });
});

export const updateProfilePicture = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Profile picture file is required', 400);
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    removeFileIfExists('profiles', req.file.filename);
    throw new AppError('User not found', 404);
  }

  if (user.profilePicture) {
    const oldFileName = path.basename(user.profilePicture);
    removeFileIfExists('profiles', oldFileName);
  }

  user.profilePicture = `/uploads/profiles/${req.file.filename}`;
  await user.save();

  sendSuccess(res, 200, 'Profile picture updated successfully', {
    user
  });
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('-password');
  if (!user) {
    throw new AppError('User not found', 404);
  }

  sendSuccess(res, 200, 'User fetched successfully', {
    user
  });
});
