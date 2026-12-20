import User from '../models/User.js';
import Listing from '../models/Listing.js';
import Message from '../models/Message.js';
import generatePickupCode from '../utils/pickupCode.js';

export async function seed() {
  if (await User.countDocuments()) return;

  const messes = await User.create([
    {
      orgName: 'Annapurna Boys Hostel Mess',
      email: 'donor@foodbridge.demo',
      password: 'FoodBridge123!',
      role: 'donor',
      emailVerified: true,
      city: 'Hyderabad',
      address: 'Block A, Hostel Road, Gachibowli',
      phone: '+91 98480 11223',
    },
    {
      orgName: 'Kaveri Girls Hostel Mess',
      email: 'kaveri@foodbridge.demo',
      password: 'FoodBridge123!',
      role: 'donor',
      emailVerified: true,
      city: 'Hyderabad',
      address: 'Block C, Campus Main Gate, Madhapur',
      phone: '+91 98480 33445',
    },
  ]);

  const ngos = await User.create([
    {
      orgName: 'Seva Bharati Annadanam',
      email: 'recipient@foodbridge.demo',
      password: 'FoodBridge123!',
      role: 'recipient',
      emailVerified: true,
      city: 'Hyderabad',
      address: '12 Kondapur Main Rd',
      phone: '+91 90001 55667',
    },
    {
      orgName: 'Robin Hood Campus Volunteers',
      email: 'rha@foodbridge.demo',
      password: 'FoodBridge123!',
      role: 'recipient',
      emailVerified: true,
      city: 'Hyderabad',
      address: 'Miyapur Community Hall',
      phone: '+91 90001 77889',
    },
  ]);

  const items = [
    {
      title: 'Pappu, Sambar & Steamed Rice',
      description: 'Freshly cooked Andhra tomato pappu, drumstick sambar, and hot rice left untouched after lunch.',
      foodType: 'veg',
      mealSlot: 'lunch',
      dietaryTags: ['vegetarian', 'vegan', 'gluten_free'],
      quantity: 14,
      unit: 'kg',
      estimatedMeals: 42,
      allergens: [],
      imageUrl: '/images/pappu-rice.jpg',
    },
    {
      title: 'Idli & Coconut Chutney',
      description: 'Soft steamed idlis packed in clean steel vessels with fresh peanut-coconut chutney.',
      foodType: 'veg',
      mealSlot: 'breakfast',
      dietaryTags: ['vegetarian', 'dairy_free'],
      quantity: 80,
      unit: 'meals',
      estimatedMeals: 40,
      allergens: ['peanuts'],
      imageUrl: '/images/idli-chutney.jpg',
    },
    {
      title: 'Chapati & Paneer Curry',
      description: 'Whole-wheat phulkas and mild paneer masala kept warm in insulated hot-cases after dinner.',
      foodType: 'veg',
      mealSlot: 'dinner',
      dietaryTags: ['vegetarian', 'nut_free'],
      quantity: 12,
      unit: 'kg',
      estimatedMeals: 36,
      allergens: ['wheat', 'milk'],
      imageUrl: '/images/chapati-paneer.jpg',
    },
    {
      title: 'Hyderabadi Chicken Biryani',
      description: 'Fresh extra deg of hostel Sunday special biryani with mirchi ka salan and raita.',
      foodType: 'non_veg',
      mealSlot: 'lunch',
      dietaryTags: ['halal', 'gluten_free'],
      quantity: 10,
      unit: 'kg',
      estimatedMeals: 30,
      allergens: ['milk'],
      imageUrl: '/images/biryani.jpg',
    },
    {
      title: 'Curd Rice & Lemon Pickle',
      description: 'Tempered dahi chawal with curry leaves and mustard, cooled and covered for evening pickup.',
      foodType: 'veg',
      mealSlot: 'lunch',
      dietaryTags: ['vegetarian', 'gluten_free'],
      quantity: 8,
      unit: 'kg',
      estimatedMeals: 24,
      allergens: ['milk'],
      imageUrl: '/images/pappu-rice.jpg',
    },
    {
      title: 'Evening Poha & Chai Snacks',
      description: 'Kanda poha topped with roasted peanuts and sev remaining after evening snacks hour.',
      foodType: 'veg',
      mealSlot: 'snacks',
      dietaryTags: ['vegetarian', 'vegan', 'dairy_free'],
      quantity: 6,
      unit: 'kg',
      estimatedMeals: 22,
      allergens: ['peanuts'],
      imageUrl: '/images/poha.jpg',
    },
    {
      title: 'Rasam & Veg Pulao',
      description: 'Pepper tomato rasam and fragrant vegetable pulao sealed in food-grade containers.',
      foodType: 'veg',
      mealSlot: 'dinner',
      dietaryTags: ['vegetarian', 'vegan'],
      quantity: 11,
      unit: 'kg',
      estimatedMeals: 33,
      allergens: [],
      imageUrl: '/images/biryani.jpg',
    },
    {
      title: 'Rava Upma & Ginger Chutney',
      description: 'Hot breakfast upma remaining from the second morning batch. Bring clean vessels.',
      foodType: 'veg',
      mealSlot: 'breakfast',
      dietaryTags: ['vegetarian'],
      quantity: 9,
      unit: 'kg',
      estimatedMeals: 28,
      allergens: ['wheat'],
      imageUrl: '/images/idli-chutney.jpg',
    },
  ];

  const coords = [
    { lat: 17.4401, lng: 78.3489 }, // Gachibowli Block A
    { lat: 17.4483, lng: 78.3915 }, // Madhapur Block C
    { lat: 17.4455, lng: 78.3498 }, // Campus Main Dining Hall
    { lat: 17.4562, lng: 78.3685 }, // Kondapur Road Mess
    { lat: 17.4342, lng: 78.3827 }, // Raidurg Hostel
    { lat: 17.4399, lng: 78.4983 }, // Secunderabad Hostel
    { lat: 17.4948, lng: 78.3996 }, // Kukatpally Block
    { lat: 17.4699, lng: 78.3578 }, // Kondapur Gate
  ];

  let claimedListing = null;

  for (let i = 0; i < items.length; i += 1) {
    const sample = items[i];
    const donor = messes[i % messes.length];
    const start = new Date(Date.now() + 30 * 60000);
    const isCompleted = i === 6;
    const isClaimed = i === 7;

    const listing = await Listing.create({
      title: sample.title,
      description: sample.description,
      category: 'cooked_meals',
      foodType: sample.foodType,
      mealSlot: sample.mealSlot,
      dietaryTags: sample.dietaryTags,
      quantity: sample.quantity,
      unit: sample.unit,
      estimatedMeals: sample.estimatedMeals,
      pickupLocation: donor.address,
      city: i === 5 ? 'Secunderabad' : 'Hyderabad',
      pickupWindowStart: start,
      pickupWindowEnd: new Date(start.getTime() + 3 * 3600000),
      expiresAt: new Date(Date.now() + 8 * 3600000),
      allergens: sample.allergens,
      imageUrl: sample.imageUrl,
      location: coords[i % coords.length],
      donor: donor._id,
      status: isCompleted ? 'completed' : isClaimed ? 'claimed' : 'available',
      claimedBy: isCompleted || isClaimed ? ngos[i % ngos.length]._id : null,
      claimedAt: isCompleted || isClaimed ? new Date(Date.now() - 1800000) : undefined,
      completedAt: isCompleted ? new Date() : undefined,
      pickupCode: isClaimed ? generatePickupCode() : undefined,
      notes: 'Collect from the mess back gate and bring clean steel vessels.',
    });

    if (isClaimed) claimedListing = listing;
  }

  if (claimedListing) {
    await Message.create([
      {
        listing: claimedListing._id,
        sender: ngos[1]._id,
        text: 'Namaste! Our volunteer van will reach the mess gate in 20 minutes.',
      },
      {
        listing: claimedListing._id,
        sender: messes[1]._id,
        text: 'Great, containers are packed near the back counter. Ask for Ramesh.',
      },
    ]);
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
