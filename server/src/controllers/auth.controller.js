import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import { signToken } from '../utils/jwt.js';
import AppError from '../utils/AppError.js';
import { env } from '../config/env.js';

export async function register(req, res) {
  const user = await User.create(req.body);
  res.status(201).json({ user, token: signToken(user.id) });
}

export async function login(req, res) {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  if (!user || !(await user.checkPassword(req.body.password))) {
    throw new AppError('Email or password is incorrect', 401);
  }
  res.json({ user, token: signToken(user.id) });
}

export const me = (req, res) => res.json({ user: req.user });

export const authConfig = (_req, res) =>
  res.json({ googleClientId: env.googleClientId || '' });

export async function googleAuth(req, res) {
  if (!env.googleClientId) {
    throw new AppError(
      'Google OAuth is not configured on the server yet. Set GOOGLE_CLIENT_ID in server/.env.',
      503,
    );
  }

  const client = new OAuth2Client(env.googleClientId);
  let payload;
  try {
    const ticket = await client.verifyIdToken({
      idToken: req.body.idToken,
      audience: env.googleClientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new AppError('Invalid or expired Google sign-in token', 401);
  }

  if (!payload?.email || !payload.email_verified) {
    throw new AppError('Google account email is not verified', 401);
  }

  const email = payload.email.toLowerCase();
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] }).select('+googleId');

  if (!user) {
    user = await User.create({
      orgName: payload.name || email.split('@')[0],
      email,
      googleId: payload.sub,
      avatar: payload.picture || '',
      role: req.body.role || 'recipient',
      city: 'Hyderabad',
      address: 'Campus pickup gate',
      phone: '',
    });
  } else if (!user.googleId) {
    user.googleId = payload.sub;
    if (!user.avatar && payload.picture) user.avatar = payload.picture;
    await user.save();
  }

  res.json({ user, token: signToken(user.id) });
}
