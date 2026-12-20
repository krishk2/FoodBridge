import Listing from '../models/Listing.js';
import User from '../models/User.js';
import { CO2E_KG_PER_MEAL } from '../constants/domain.js';
import { predictDishes } from '../ml/model.js';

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

export function predictSurplus(req, res) {
  res.json(
    predictDishes({
      students: req.query.students,
      day: req.query.day,
    }),
  );
}

