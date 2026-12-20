import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  forgotPasswordSchema,
  googleAuthSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '../validators/auth.validator.js';
import * as c from '../controllers/auth.controller.js';

const router = Router();
router.get('/config', c.authConfig);
router.post('/register', validate(registerSchema), asyncHandler(c.register));
router.post('/login', validate(loginSchema), asyncHandler(c.login));
router.post('/refresh', asyncHandler(c.refresh));
router.post('/logout', asyncHandler(c.logout));
router.post('/google', validate(googleAuthSchema), asyncHandler(c.googleAuth));
router.post('/verify-email', validate(verifyEmailSchema), asyncHandler(c.verifyEmail));
router.post('/resend-verification', protect, asyncHandler(c.resendVerification));
router.post('/forgot-password', validate(forgotPasswordSchema), asyncHandler(c.forgotPassword));
router.post('/reset-password', validate(resetPasswordSchema), asyncHandler(c.resetPassword));
router.get('/me', protect, asyncHandler(c.me));

export default router;
