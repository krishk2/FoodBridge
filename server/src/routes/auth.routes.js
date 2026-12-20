import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import { registerSchema, loginSchema, googleAuthSchema } from '../validators/auth.validator.js';
import * as c from '../controllers/auth.controller.js';

const router = Router();
router.get('/config', c.authConfig);
router.post('/register', validate(registerSchema), asyncHandler(c.register));
router.post('/login', validate(loginSchema), asyncHandler(c.login));
router.post('/google', validate(googleAuthSchema), asyncHandler(c.googleAuth));
router.get('/me', protect, asyncHandler(c.me));

export default router;
