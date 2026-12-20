import Listing from '../models/Listing.js';
import Message from '../models/Message.js';
import AppError from '../utils/AppError.js';
import generatePickupCode from '../utils/pickupCode.js';
import { LISTING_STATUSES } from '../constants/domain.js';

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const idOf = (ref) => String(ref?._id ?? ref ?? '');

export async function list(req, res) {
  const q = req.query;
  const filter = {};
  const isMine = q.mine === 'true';

  if (isMine) {
    if (!req.user) {
      throw new AppError('Please sign in to view your listings', 401);
    }
    if (req.user.role === 'donor') {
      filter.donor = req.user._id;
    } else {
      filter.claimedBy = req.user._id;
    }
    if (q.status && q.status !== 'all') {
      filter.status = q.status;
    }
  } else {
    const status = q.status || LISTING_STATUSES.AVAILABLE;
    filter.status = status;
    if (status === LISTING_STATUSES.AVAILABLE && q.includeExpired !== 'true') {
      filter.expiresAt = { $gt: new Date() };
    }
  }

  if (q.category) filter.category = q.category;
  if (q.foodType) filter.foodType = q.foodType;
  if (q.mealSlot) filter.mealSlot = q.mealSlot;
  if (q.city) filter.city = new RegExp(escapeRegex(q.city.trim()), 'i');
  if (q.dietary) filter.dietaryTags = q.dietary;

  if (q.expiringSoon === 'true') {
    const now = new Date();
    const soon = new Date(Date.now() + 48 * 3600000);
    filter.expiresAt = { $lte: soon, $gt: now };
  }

  if (q.search && q.search.trim()) {
    filter.$text = { $search: q.search.trim() };
  }

  const page = Math.max(1, Number.parseInt(q.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(q.limit, 10) || 12));
  const sort =
    q.sort === 'newest'
      ? { createdAt: -1 }
      : q.sort === 'meals'
        ? { estimatedMeals: -1 }
        : { expiresAt: 1 };

  const [items, total] = await Promise.all([
    Listing.find(filter)
      .populate('donor', 'orgName city')
      .populate('claimedBy', 'orgName city')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Listing.countDocuments(filter),
  ]);

  res.json({
    items,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  });
}

export async function detail(req, res) {
  const item = await Listing.findById(req.params.id)
    .select('+pickupCode')
    .populate('donor', 'orgName city address phone')
    .populate('claimedBy', 'orgName city');

  if (!item) {
    throw new AppError('Listing not found', 404);
  }

  const viewerId = req.user ? String(req.user._id) : '';
  const isParticipant = viewerId && [idOf(item.donor), idOf(item.claimedBy)].includes(viewerId);
  if (!isParticipant) {
    item.pickupCode = undefined;
  }

  res.json({ listing: item });
}

export async function create(req, res) {
  const listing = await Listing.create({ ...req.body, donor: req.user._id });
  await listing.populate('donor', 'orgName city');
  res.status(201).json({ listing });
}

export async function update(req, res) {
  const item = await Listing.findOneAndUpdate(
    { _id: req.params.id, donor: req.user._id, status: LISTING_STATUSES.AVAILABLE },
    req.body,
    { new: true, runValidators: true },
  ).populate('donor', 'orgName city');

  if (!item) {
    throw new AppError('Available listing not found or you are not its donor', 404);
  }
  res.json({ listing: item });
}

export async function remove(req, res) {
  const item = await Listing.findOneAndUpdate(
    { _id: req.params.id, donor: req.user._id, status: LISTING_STATUSES.AVAILABLE },
    { status: LISTING_STATUSES.CANCELLED },
    { new: true },
  );

  if (!item) {
    throw new AppError('Available listing not found or you are not its donor', 404);
  }
  res.json({ listing: item });
}

export async function claim(req, res) {
  const item = await Listing.findOneAndUpdate(
    {
      _id: req.params.id,
      status: LISTING_STATUSES.AVAILABLE,
      expiresAt: { $gt: new Date() },
    },
    {
      status: LISTING_STATUSES.CLAIMED,
      claimedBy: req.user._id,
      claimedAt: new Date(),
      pickupCode: generatePickupCode(),
    },
    { new: true },
  )
    .select('+pickupCode')
    .populate('donor', 'orgName city address phone')
    .populate('claimedBy', 'orgName city');

  if (!item) {
    throw new AppError('This listing is unavailable or expired', 409);
  }
  res.json({ listing: item });
}

export async function cancelClaim(req, res) {
  const item = await Listing.findOneAndUpdate(
    { _id: req.params.id, claimedBy: req.user._id, status: LISTING_STATUSES.CLAIMED },
    { status: LISTING_STATUSES.AVAILABLE, claimedBy: null, claimedAt: null, $unset: { pickupCode: 1 } },
    { new: true },
  ).populate('donor', 'orgName city address phone');

  if (!item) {
    throw new AppError('Claim not found', 404);
  }
  res.json({ listing: item });
}

export async function complete(req, res) {
  const item = await Listing.findOne({
    _id: req.params.id,
    donor: req.user._id,
    status: LISTING_STATUSES.CLAIMED,
  }).select('+pickupCode');

  if (!item) {
    throw new AppError('Claimed listing not found', 404);
  }

  const submittedCode = String(req.body.pickupCode || '').trim().toUpperCase();
  if (!submittedCode || item.pickupCode !== submittedCode) {
    throw new AppError('Pickup code does not match', 400);
  }

  item.status = LISTING_STATUSES.COMPLETED;
  item.completedAt = new Date();
  await item.save();
  await item.populate('donor', 'orgName city address phone');
  await item.populate('claimedBy', 'orgName city');

  res.json({ listing: item });
}

export async function cancel(req, res) {
  const item = await Listing.findOneAndUpdate(
    {
      _id: req.params.id,
      donor: req.user._id,
      status: { $in: [LISTING_STATUSES.AVAILABLE, LISTING_STATUSES.CLAIMED] },
    },
    { status: LISTING_STATUSES.CANCELLED },
    { new: true },
  )
    .populate('donor', 'orgName city address phone')
    .populate('claimedBy', 'orgName city');

  if (!item) {
    throw new AppError('Listing not found or already closed', 404);
  }
  res.json({ listing: item });
}

async function assertParticipant(listingId, userId) {
  const item = await Listing.findById(listingId).select('donor claimedBy status');
  if (!item) throw new AppError('Listing not found', 404);
  const viewer = String(userId);
  const allowed = [idOf(item.donor), idOf(item.claimedBy)].filter(Boolean);
  if (!allowed.includes(viewer)) {
    throw new AppError('Only the mess and claiming organization can view pickup chat', 403);
  }
  return item;
}

export async function getMessages(req, res) {
  await assertParticipant(req.params.id, req.user._id);
  const messages = await Message.find({ listing: req.params.id })
    .populate('sender', 'orgName role')
    .sort({ createdAt: 1 })
    .limit(100);
  res.json({ messages });
}

export async function sendMessage(req, res) {
  await assertParticipant(req.params.id, req.user._id);
  const msg = await Message.create({
    listing: req.params.id,
    sender: req.user._id,
    text: req.body.text,
  });
  await msg.populate('sender', 'orgName role');
  res.status(201).json({ message: msg });
}

