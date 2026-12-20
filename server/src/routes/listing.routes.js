import { Router } from 'express';
import { protect, optionalAuth, requireRole, requireVerified } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  listingSchema,
  updateListingSchema,
  completeListingSchema,
  messageSchema,
} from '../validators/listing.validator.js';
import * as c from '../controllers/listing.controller.js';

const router = Router();

router.get('/', optionalAuth, asyncHandler(c.list));
router.get('/:id', optionalAuth, asyncHandler(c.detail));
router.post(
  '/',
  protect,
  requireRole('donor'),
  requireVerified,
  validate(listingSchema),
  asyncHandler(c.create),
);
router.patch('/:id', protect, requireRole('donor'), validate(updateListingSchema), asyncHandler(c.update));
router.delete('/:id', protect, requireRole('donor'), asyncHandler(c.remove));
router.post('/:id/claim', protect, requireRole('recipient'), requireVerified, asyncHandler(c.claim));
router.post('/:id/cancel-claim', protect, requireRole('recipient'), asyncHandler(c.cancelClaim));
router.post('/:id/complete', protect, requireRole('donor'), validate(completeListingSchema), asyncHandler(c.complete));
router.post('/:id/cancel', protect, requireRole('donor'), asyncHandler(c.cancel));
router.get('/:id/messages', protect, asyncHandler(c.getMessages));
router.post('/:id/messages', protect, validate(messageSchema), asyncHandler(c.sendMessage));

export default router;
