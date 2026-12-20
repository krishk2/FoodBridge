import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { env } from '../config/env.js';
import { ACCESS_COOKIE } from '../utils/jwt.js';

function extractAccessToken(req) {
  const header = req.headers.authorization || '';
  if (/^Bearer\s+/i.test(header)) {
    return header.replace(/^Bearer\s+/i, '').trim();
  }
  return req.cookies?.[ACCESS_COOKIE] || '';
}

export async function protect(req, _res, next) {
  try {
    const token = extractAccessToken(req);
    if (!token) throw new AppError('Please sign in to continue', 401);
    const { id } = jwt.verify(token, env.jwtSecret);
    req.user = await User.findById(id);
    if (!req.user) throw new AppError('Account not found', 401);
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req, res, next) {
  if (!extractAccessToken(req)) return next();
  return protect(req, res, next);
}

export const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user?.role)
    ? next()
    : next(new AppError('You do not have permission to do that', 403));

export const requireVerified = (req, _res, next) =>
  req.user?.emailVerified
    ? next()
    : next(
        new AppError(
          'Please verify your email address before posting or claiming meals.',
          403,
        ),
      );
