import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const ACCESS_COOKIE = 'fb_access';
export const REFRESH_COOKIE = 'fb_refresh';

export const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

export const randomOpaqueToken = () => crypto.randomBytes(32).toString('hex');

export const signToken = (id) =>
  jwt.sign({ id }, env.jwtSecret, { expiresIn: env.accessTokenExpiresIn });

export function setAuthCookies(res, accessToken, refreshToken) {
  const base = {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
  };

  res.cookie(ACCESS_COOKIE, accessToken, {
    ...base,
    path: '/',
    maxAge: 15 * 60 * 1000,
  });

  if (refreshToken) {
    res.cookie(REFRESH_COOKIE, refreshToken, {
      ...base,
      path: '/api/auth',
      maxAge: env.refreshTokenDays * 24 * 60 * 60 * 1000,
    });
  }
}

export function clearAuthCookies(res) {
  const base = {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
  };
  res.clearCookie(ACCESS_COOKIE, { ...base, path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...base, path: '/api/auth' });
}

export function parseCookieHeader(header = '') {
  const out = {};
  String(header)
    .split(';')
    .forEach((pair) => {
      const idx = pair.indexOf('=');
      if (idx === -1) return;
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      out[key] = decodeURIComponent(val);
    });
  return out;
}
