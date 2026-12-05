import User from '../models/User.js';
import { asyncHandler } from '../middleware/authMiddleware.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { clearTokenCookie, generateToken, setTokenCookie } from '../utils/generateToken.js';

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    throw new AppError('An account with this email already exists', 409);
  }

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password,
    isOnline: true,
    lastSeen: new Date()
  });

  const token = generateToken(user._id);
  setTokenCookie(res, token);

  sendSuccess(res, 201, 'User registered successfully', {
    user,
    token
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password', 401);
  }

  user.isOnline = true;
  user.lastSeen = new Date();
  await user.save({ validateBeforeSave: false });

  const token = generateToken(user._id);
  setTokenCookie(res, token);

  sendSuccess(res, 200, 'Login successful', {
    user: user.toJSON(),
    token
  });
});

export const logout = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, {
    isOnline: false,
    lastSeen: new Date()
  });

  clearTokenCookie(res);
  sendSuccess(res, 200, 'Logged out successfully', {});
});

export const getCurrentUser = asyncHandler(async (req, res) => {
  sendSuccess(res, 200, 'Current user fetched successfully', {
    user: req.user
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const isMatch = await user.matchPassword(currentPassword);
  if (!isMatch) {
    throw new AppError('Current password is incorrect', 401);
  }

  user.password = newPassword;
  await user.save();

  const token = generateToken(user._id);
  setTokenCookie(res, token);

  sendSuccess(res, 200, 'Password changed successfully', {
    token
  });
});
