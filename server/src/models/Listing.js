import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category: {
      type: String,
      required: true,
      enum: ['cooked_meals', 'bakery', 'produce', 'dairy', 'packaged', 'beverages'],
    },
    foodType: { type: String, enum: ['veg', 'non_veg'], default: 'veg', index: true },
    mealSlot: {
      type: String,
      enum: ['breakfast', 'lunch', 'snacks', 'dinner'],
      default: 'lunch',
      index: true,
    },
    dietaryTags: [String],
    quantity: { type: Number, required: true, min: 1 },
    unit: { type: String, required: true },
    estimatedMeals: { type: Number, required: true, min: 0 },
    pickupLocation: { type: String, required: true },
    city: { type: String, required: true, index: true },
    pickupWindowStart: { type: Date, required: true },
    pickupWindowEnd: { type: Date, required: true },
    expiresAt: { type: Date, required: true, index: true },
    allergens: [String],
    imageUrl: { type: String, default: '' },
    location: {
      lat: { type: Number },
      lng: { type: Number },
    },
    donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    claimedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    claimedAt: Date,
    completedAt: Date,
    status: {
      type: String,
      enum: ['available', 'claimed', 'completed', 'cancelled'],
      default: 'available',
      index: true,
    },
    pickupCode: { type: String, select: false },
    notes: String,
  },
  { timestamps: true },
);

schema.index({ status: 1, city: 1, expiresAt: 1 });
schema.index({ title: 'text', description: 'text' });

export default mongoose.model('Listing', schema);

