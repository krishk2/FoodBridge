import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { env } from '../config/env.js';

export async function protect(req, _res, next) {
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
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
  if (!req.headers.authorization) return next();
  return protect(req, res, next);
}

export const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user?.role)
    ? next()
    : next(new AppError('You do not have permission to do that', 403));

