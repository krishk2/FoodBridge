import { describe, it, expect } from 'vitest';
import { formatCategory, formatTag, timeLeft, toLocalDateTimeInput } from '../utils/format.js';

describe('format helpers', () => {
  it('formats category names and dietary tags', () => {
    expect(formatCategory('cooked_meals')).toBe('Cooked Meals');
    expect(formatTag('gluten_free')).toBe('Gluten Free');
  });

  it('reports expired and remaining durations', () => {
    expect(timeLeft('2000-01-01')).toBe('Expired');
    expect(timeLeft(new Date(Date.now() + 2 * 3600000))).toMatch(/h left$/);
    expect(timeLeft(new Date(Date.now() + 30 * 60000))).toMatch(/m left$/);
  });

  it('formats datetime-local values safely', () => {
    expect(toLocalDateTimeInput('')).toBe('');
    expect(toLocalDateTimeInput('invalid')).toBe('');
    expect(toLocalDateTimeInput('2026-06-01T12:30:00.000Z')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });
});
