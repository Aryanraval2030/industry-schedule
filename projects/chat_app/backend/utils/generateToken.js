import jwt from 'jsonwebtoken';

const TOKEN_EXPIRY = '7d';
const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Sign a JWT for the given user ID and attach it as an HTTP-only cookie.
 * @param {import('express').Response} res
 * @param {string | import('mongoose').Types.ObjectId} userId
 * @returns {string} Signed JWT token
 */
const generateToken = (res, userId) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  const token = jwt.sign({ userId: userId.toString() }, secret, {
    expiresIn: TOKEN_EXPIRY,
  });

  const isProduction = process.env.NODE_ENV === 'production';

  res.cookie('jwt', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: COOKIE_MAX_AGE_MS,
  });

  return token;
};

export default generateToken;
