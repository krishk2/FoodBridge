import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import RefreshToken from '../models/RefreshToken.js';
import AuthToken from '../models/AuthToken.js';
import AppError from '../utils/AppError.js';
import { env } from '../config/env.js';
import {
  REFRESH_COOKIE,
  clearAuthCookies,
  hashToken,
  randomOpaqueToken,
  setAuthCookies,
  signToken,
} from '../utils/jwt.js';
import { sendPasswordResetEmail, sendVerificationEmail } from '../utils/mailer.js';

async function issueSession(res, req, user) {
  const accessToken = signToken(user.id);
  const rawRefresh = randomOpaqueToken();
  await RefreshToken.create({
    user: user._id,
    tokenHash: hashToken(rawRefresh),
    expiresAt: new Date(Date.now() + env.refreshTokenDays * 24 * 60 * 60 * 1000),
    userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
  });
  setAuthCookies(res, accessToken, rawRefresh);
  return accessToken;
}

async function createOneTimeToken(userId, type, ttlMs) {
  await AuthToken.deleteMany({ user: userId, type });
  const raw = randomOpaqueToken();
  await AuthToken.create({
    user: userId,
    type,
    tokenHash: hashToken(raw),
    expiresAt: new Date(Date.now() + ttlMs),
  });
  return raw;
}

export async function register(req, res) {
  const user = await User.create({ ...req.body, emailVerified: false });
  const verifyToken = await createOneTimeToken(user._id, 'verify_email', 24 * 3600000);
  await sendVerificationEmail(user, verifyToken);
  const token = await issueSession(res, req, user);
  res.status(201).json({
    user,
    token,
    message: 'Account created! Please check your email to verify your address.',
  });
}

export async function login(req, res) {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  if (!user || !(await user.checkPassword(req.body.password))) {
    throw new AppError('Email or password is incorrect', 401);
  }
  const token = await issueSession(res, req, user);
  res.json({ user, token });
}

export async function refresh(req, res) {
  const raw = req.cookies?.[REFRESH_COOKIE] || req.body?.refreshToken || '';
  if (!raw) throw new AppError('Refresh token missing', 401);

  const tokenHash = hashToken(raw);
  // Single-use rotation: atomically consume the old refresh token
  const existing = await RefreshToken.findOneAndDelete({ tokenHash });
  if (!existing || existing.expiresAt <= new Date()) {
    clearAuthCookies(res);
    throw new AppError('Session expired — please sign in again', 401);
  }

  const user = await User.findById(existing.user);
  if (!user) {
    clearAuthCookies(res);
    throw new AppError('Account not found', 401);
  }

  const token = await issueSession(res, req, user);
  res.json({ user, token });
}

export async function logout(req, res) {
  const raw = req.cookies?.[REFRESH_COOKIE] || '';
  if (raw) {
    await RefreshToken.deleteOne({ tokenHash: hashToken(raw) });
  }
  clearAuthCookies(res);
  res.json({ message: 'Signed out' });
}

export const me = (req, res) => res.json({ user: req.user });

export const authConfig = (_req, res) =>
  res.json({ googleClientId: env.googleClientId || '' });

export async function verifyEmail(req, res) {
  const tokenHash = hashToken(req.body.token);
  const record = await AuthToken.findOneAndDelete({ tokenHash, type: 'verify_email' });
  if (!record || record.expiresAt <= new Date()) {
    throw new AppError('Verification link is invalid or expired', 400);
  }

  const user = await User.findByIdAndUpdate(
    record.user,
    { emailVerified: true },
    { new: true },
  );
  if (!user) throw new AppError('Account not found', 404);
  res.json({ user, message: 'Email verified! You can now post and claim surplus meals.' });
}

export async function resendVerification(req, res) {
  if (req.user.emailVerified) {
    res.json({ message: 'Your email is already verified.' });
    return;
  }
  const verifyToken = await createOneTimeToken(req.user._id, 'verify_email', 24 * 3600000);
  await sendVerificationEmail(req.user, verifyToken);
  res.json({ message: 'Verification email sent.' });
}

export async function forgotPassword(req, res) {
  const user = await User.findOne({ email: req.body.email.toLowerCase() });
  if (user) {
    const resetToken = await createOneTimeToken(user._id, 'reset_password', 3600000);
    await sendPasswordResetEmail(user, resetToken);
  }
  // Always return generic success message to prevent email enumeration
  res.json({
    message: 'If an account with that email exists, a password reset link has been sent.',
  });
}

export async function resetPassword(req, res) {
  const tokenHash = hashToken(req.body.token);
  const record = await AuthToken.findOneAndDelete({ tokenHash, type: 'reset_password' });
  if (!record || record.expiresAt <= new Date()) {
    throw new AppError('Reset link is invalid or expired', 400);
  }

  const user = await User.findById(record.user).select('+password');
  if (!user) throw new AppError('Account not found', 404);

  user.password = req.body.password;
  await user.save();

  // Revoke all active sessions after password reset
  await RefreshToken.deleteMany({ user: user._id });
  clearAuthCookies(res);

  res.json({ message: 'Password reset successfully. Please sign in with your new password.' });
}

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
      emailVerified: true,
      role: req.body.role || 'recipient',
      city: 'Hyderabad',
      address: 'Campus pickup gate',
      phone: '',
    });
  } else {
    let dirty = false;
    if (!user.googleId) {
      user.googleId = payload.sub;
      dirty = true;
    }
    if (!user.emailVerified) {
      user.emailVerified = true;
      dirty = true;
    }
    if (!user.avatar && payload.picture) {
      user.avatar = payload.picture;
      dirty = true;
    }
    if (dirty) await user.save();
  }

  const token = await issueSession(res, req, user);
  res.json({ user, token });
}
