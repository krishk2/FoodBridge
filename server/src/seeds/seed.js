import User from '../models/User.js';
import Listing from '../models/Listing.js';
import generatePickupCode from '../utils/pickupCode.js';

export async function seed() {
  if (await User.countDocuments()) return;

  const donors = await User.create([
    {
      orgName: 'Juniper & Grain Bakery',
      email: 'donor@foodbridge.demo',
      password: 'FoodBridge123!',
      role: 'donor',
      city: 'Portland',
      address: '14 SE Main St',
      phone: '503-555-0101',
    },
    {
      orgName: 'Green Table Kitchen',
      email: 'kitchen@foodbridge.demo',
      password: 'FoodBridge123!',
      role: 'donor',
      city: 'Portland',
      address: '22 Alberta St',
      phone: '503-555-0102',
    },
  ]);

  const recipients = await User.create([
    {
      orgName: 'Rose Haven Community',
      email: 'recipient@foodbridge.demo',
      password: 'FoodBridge123!',
      role: 'recipient',
      city: 'Portland',
      address: '1740 NW Glisan St',
      phone: '503-555-0201',
    },
    {
      orgName: 'Eastside Neighbour Hub',
      email: 'hub@foodbridge.demo',
      password: 'FoodBridge123!',
      role: 'recipient',
      city: 'Portland',
      address: '82 SE 8th Ave',
      phone: '503-555-0202',
    },
  ]);

  const sampleItems = [
    {
      title: 'Morning sourdough loaves',
      description: 'Artisan loaves baked before dawn, still crisp and ready for family tables.',
      category: 'bakery',
      dietaryTags: ['vegan', 'dairy_free'],
      unit: 'loaves',
      allergens: ['wheat'],
    },
    {
      title: 'Organic market vegetables',
      description: 'Seasonal crates of kale, carrots, squash, and peppers sorted this afternoon.',
      category: 'produce',
      dietaryTags: ['vegan', 'gluten_free', 'nut_free'],
      unit: 'boxes',
      allergens: [],
    },
    {
      title: 'Warm red lentil bowls',
      description: 'Batch-cooked ginger lentil bowls packed in sealed compostable containers.',
      category: 'cooked_meals',
      dietaryTags: ['vegetarian', 'halal', 'gluten_free'],
      unit: 'meals',
      allergens: [],
    },
    {
      title: 'Cultured yoghurt cups',
      description: 'Chilled single-serve yoghurt cups with three days left before best-by.',
      category: 'dairy',
      dietaryTags: ['vegetarian', 'gluten_free', 'nut_free'],
      unit: 'packs',
      allergens: ['milk'],
    },
  ];

  for (let i = 0; i < 12; i += 1) {
    const sample = sampleItems[i % sampleItems.length];
    const donor = donors[i % donors.length];
    const start = new Date(Date.now() + ((i % 4) + 1) * 3600000);
    const isCompleted = i === 8;
    const isClaimed = i === 9;

    await Listing.create({
      title: sample.title,
      description: sample.description,
      category: sample.category,
      dietaryTags: sample.dietaryTags,
      quantity: 12 + i,
      unit: sample.unit,
      estimatedMeals: 10 + i * 2,
      pickupLocation: donor.address,
      city: i % 5 === 0 ? 'Beaverton' : 'Portland',
      pickupWindowStart: start,
      pickupWindowEnd: new Date(start.getTime() + 3 * 3600000),
      expiresAt: new Date(Date.now() + ((i % 3) + 1) * 86400000),
      allergens: sample.allergens,
      donor: donor._id,
      status: isCompleted ? 'completed' : isClaimed ? 'claimed' : 'available',
      claimedBy: isCompleted || isClaimed ? recipients[i % recipients.length]._id : null,
      claimedAt: isCompleted || isClaimed ? new Date(Date.now() - 3600000) : undefined,
      completedAt: isCompleted ? new Date() : undefined,
      pickupCode: isClaimed ? generatePickupCode() : undefined,
      notes: i % 3 === 0 ? 'Ring the side loading bell upon arrival.' : undefined,
    });
  }

  console.log(
    'FoodBridge demo accounts: donor@foodbridge.demo / FoodBridge123! | recipient@foodbridge.demo / FoodBridge123!',
  );
}

if (process.argv[1]?.endsWith('seed.js')) {
  const { connectDB, closeDB } = await import('../config/db.js');
  await connectDB();
  await seed();
  await closeDB();
}

