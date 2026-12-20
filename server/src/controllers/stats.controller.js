import Listing from '../models/Listing.js';
import User from '../models/User.js';
import { CO2E_KG_PER_MEAL } from '../constants/domain.js';

export async function stats(_req, res) {
  const [done, categories, available, donors, recipients] = await Promise.all([
    Listing.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: null, count: { $sum: 1 }, meals: { $sum: '$estimatedMeals' } } },
    ]),
    Listing.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: '$category', count: { $sum: 1 }, meals: { $sum: '$estimatedMeals' } } },
      { $sort: { meals: -1 } },
    ]),
    Listing.countDocuments({ status: 'available', expiresAt: { $gt: new Date() } }),
    User.countDocuments({ role: 'donor' }),
    User.countDocuments({ role: 'recipient' }),
  ]);

  const totals = done[0] || { count: 0, meals: 0 };
  res.json({
    rescuedListings: totals.count,
    estimatedMealsSaved: totals.meals,
    co2ePreventedKg: +(totals.meals * CO2E_KG_PER_MEAL).toFixed(1),
    activeAvailableListings: available,
    activeDonors: donors,
    activeRecipients: recipients,
    categoryBreakdown: categories,
  });
}

export async function myStats(req, res) {
  const ownerField = req.user.role === 'donor' ? 'donor' : 'claimedBy';
  const baseMatch = { [ownerField]: req.user._id };

  const [done, activeCount] = await Promise.all([
    Listing.aggregate([
      { $match: { ...baseMatch, status: 'completed' } },
      { $group: { _id: null, count: { $sum: 1 }, meals: { $sum: '$estimatedMeals' } } },
    ]),
    Listing.countDocuments({ ...baseMatch, status: { $in: ['available', 'claimed'] } }),
  ]);

  const totals = done[0] || { count: 0, meals: 0 };
  res.json({
    count: totals.count,
    meals: totals.meals,
    co2ePreventedKg: +(totals.meals * CO2E_KG_PER_MEAL).toFixed(1),
    activeCount,
  });
}

// Simple campus mess leftover estimator based on WT_project mess CSV baseline (per 500 students)
const DISH_BASELINES = {
  pappu: { label: 'Pappu (Dal)', kgPerStudent: 0.025, leftoverRate: 0.16 },
  rasam: { label: 'Rasam', kgPerStudent: 0.024, leftoverRate: 0.18 },
  sambar: { label: 'Sambar', kgPerStudent: 0.022, leftoverRate: 0.15 },
  rice: { label: 'Steamed Rice', kgPerStudent: 0.14, leftoverRate: 0.12 },
  chapati: { label: 'Chapati / Roti', kgPerStudent: 0.08, leftoverRate: 0.1 },
  curd_rice: { label: 'Curd Rice', kgPerStudent: 0.06, leftoverRate: 0.14 },
};

const DAY_FACTOR = {
  Monday: 1.05,
  Tuesday: 0.98,
  Wednesday: 1.0,
  Thursday: 0.96,
  Friday: 1.12,
  Saturday: 1.25,
  Sunday: 1.28,
};

export function predictSurplus(req, res) {
  const students = Math.min(5000, Math.max(50, Number(req.query.students) || 500));
  const day = DAY_FACTOR[req.query.day] ? req.query.day : 'Saturday';
  const factor = DAY_FACTOR[day];

  const items = Object.entries(DISH_BASELINES).map(([key, cfg]) => {
    const cookedKg = +(students * cfg.kgPerStudent).toFixed(1);
    const leftoverKg = +(cookedKg * cfg.leftoverRate * factor).toFixed(1);
    return { key, label: cfg.label, cookedKg, leftoverKg };
  });

  const totalLeftoverKg = +items.reduce((sum, item) => sum + item.leftoverKg, 0).toFixed(1);
  res.json({
    students,
    day,
    totalLeftoverKg,
    estimatedMeals: Math.round(totalLeftoverKg * 3),
    items,
  });
}

