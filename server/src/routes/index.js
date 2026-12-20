import { Router } from 'express';
import authRoutes from './auth.routes.js';
import listingRoutes from './listing.routes.js';
import statsRoutes from './stats.routes.js';
import mlRoutes from './ml.routes.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ status: 'ok' }));
router.use('/auth', authRoutes);
router.use('/listings', listingRoutes);
router.use('/stats', statsRoutes);
router.use('/ml', mlRoutes);

export default router;

