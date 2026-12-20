import { z } from 'zod';
import { CATEGORIES, DIETARY_TAGS, FOOD_TYPES, MEAL_SLOTS, UNITS } from '../constants/domain.js';

const baseListingSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(5).max(1000),
  category: z.enum(CATEGORIES),
  foodType: z.enum(FOOD_TYPES).default('veg'),
  mealSlot: z.enum(MEAL_SLOTS).default('lunch'),
  dietaryTags: z.array(z.enum(DIETARY_TAGS)).default([]),
  quantity: z.coerce.number().positive(),
  unit: z.enum(UNITS).or(z.string().trim().min(1).max(30)),
  estimatedMeals: z.coerce.number().nonnegative(),
  pickupLocation: z.string().trim().min(2).max(200),
  city: z.string().trim().min(2).max(80),
  pickupWindowStart: z.coerce.date(),
  pickupWindowEnd: z.coerce.date(),
  expiresAt: z.coerce.date(),
  allergens: z.array(z.string().trim().min(1).max(50)).default([]),
  imageUrl: z
    .string()
    .trim()
    .refine((v) => !v || v.startsWith('/') || /^https?:\/\//i.test(v), {
      message: 'Image URL must be an http(s) URL or local /images path',
    })
    .optional(),
  location: z
    .object({
      lat: z.coerce.number().min(-90).max(90),
      lng: z.coerce.number().min(-180).max(180),
    })
    .optional(),
  notes: z.string().trim().max(500).optional(),
});

export const listingSchema = baseListingSchema
  .refine((d) => d.pickupWindowEnd > d.pickupWindowStart, {
    message: 'Pickup window end must be after start',
    path: ['pickupWindowEnd'],
  })
  .refine((d) => d.expiresAt >= d.pickupWindowStart, {
    message: 'Expiry must not be before pickup window starts',
    path: ['expiresAt'],
  });

export const updateListingSchema = baseListingSchema.partial().refine(
  (d) => !d.pickupWindowStart || !d.pickupWindowEnd || d.pickupWindowEnd > d.pickupWindowStart,
  {
    message: 'Pickup window end must be after start',
    path: ['pickupWindowEnd'],
  },
);

export const completeListingSchema = z.object({
  pickupCode: z
    .string()
    .trim()
    .min(4)
    .max(12)
    .transform((v) => v.toUpperCase()),
});

export const messageSchema = z.object({
  text: z.string().trim().min(1).max(500),
});

