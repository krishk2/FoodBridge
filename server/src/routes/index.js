import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './auth.routes.js';
import listingRoutes from './listing.routes.js';
import statsRoutes from './stats.routes.js';
import mlRoutes from './ml.routes.js';
import uploadRoutes from './upload.routes.js';
import pushRoutes from './push.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? 'ok' : 'degraded',
    database: dbReady ? 'connected' : 'disconnected',
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/listings', listingRoutes);
router.use('/stats', statsRoutes);
router.use('/ml', mlRoutes);
router.use('/uploads', uploadRoutes);
router.use('/push', pushRoutes);

export default router;
