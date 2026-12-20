import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';
import * as c from '../controllers/stats.controller.js';

const r = Router();
r.get('/', asyncHandler(c.stats));
r.get('/me', protect, asyncHandler(c.myStats));
r.get('/predict', c.predictSurplus);

export default r;
