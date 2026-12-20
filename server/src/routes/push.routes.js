import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';
import AppError from '../utils/AppError.js';
import PushSubscription from '../models/PushSubscription.js';
import { env } from '../config/env.js';
import { isPushConfigured } from '../utils/push.js';

const router = Router();

router.get('/config', (_req, res) => {
  res.json({
    enabled: isPushConfigured(),
    publicKey: isPushConfigured() ? env.vapidPublicKey : '',
  });
});

router.post(
  '/subscribe',
  protect,
  asyncHandler(async (req, res) => {
    const { endpoint, keys } = req.body || {};
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      throw new AppError('Invalid push subscription payload', 400);
    }
    await PushSubscription.findOneAndUpdate(
      { endpoint },
      { user: req.user._id, endpoint, keys },
      { upsert: true, new: true },
    );
    res.status(201).json({ message: 'Push alerts enabled' });
  }),
);

router.delete(
  '/unsubscribe',
  protect,
  asyncHandler(async (req, res) => {
    const endpoint = req.body?.endpoint;
    if (endpoint) {
      await PushSubscription.deleteOne({ endpoint, user: req.user._id });
    } else {
      await PushSubscription.deleteMany({ user: req.user._id });
    }
    res.json({ message: 'Push alerts disabled' });
  }),
);

export default router;
