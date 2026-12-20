export const ROLES = Object.freeze({
  DONOR: 'donor',
  RECIPIENT: 'recipient',
});

export const CATEGORIES = Object.freeze([
  'cooked_meals',
  'bakery',
  'produce',
  'dairy',
  'packaged',
  'beverages',
]);

export const DIETARY_TAGS = Object.freeze([
  'vegetarian',
  'vegan',
  'halal',
  'gluten_free',
  'nut_free',
  'dairy_free',
]);

export const UNITS = Object.freeze([
  'meals',
  'kg',
  'boxes',
  'loaves',
  'packs',
  'liters',
]);

export const LISTING_STATUSES = Object.freeze({
  AVAILABLE: 'available',
  CLAIMED: 'claimed',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
});

export const FOOD_TYPES = Object.freeze(['veg', 'non_veg']);
export const MEAL_SLOTS = Object.freeze(['breakfast', 'lunch', 'snacks', 'dinner']);

// Estimated kg CO2e prevented per rescued meal (conservative midpoint estimate)
export const CO2E_KG_PER_MEAL = 1.25;
