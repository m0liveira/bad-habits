import { HABIT_ICON_KEYS, isHabitIcon, suggestIcons } from '../icons';

it('has about 40 unique icon keys and no unknown', () => {
  expect(new Set(HABIT_ICON_KEYS).size).toBe(HABIT_ICON_KEYS.length);
  expect(HABIT_ICON_KEYS.length).toBeGreaterThanOrEqual(36);
  expect(HABIT_ICON_KEYS).not.toContain('unknown');
});

it('suggests matching icons first, then defaults, without duplicates', () => {
  expect(suggestIcons('Read', 6)[0]).toBe('book-open');
  expect(suggestIcons('Gym', 6)[0]).toBe('dumbbell');
  expect(suggestIcons('Drinks', 6).slice(0, 2)).toEqual(['wine', 'beer']);
  const s = suggestIcons('Save money', 6);
  expect(s[0]).toBe('piggy-bank');
  expect(new Set(s).size).toBe(6);
  expect(suggestIcons('', 6)).toEqual([
    'book-open',
    'dumbbell',
    'footprints',
    'droplet',
    'piggy-bank',
    'moon',
  ]);
});

it('always returns the requested count and only curated keys', () => {
  for (const name of ['', 'read', 'xyz', 'drink water', 'smoking']) {
    for (const count of [1, 6, 8, 12]) {
      const s = suggestIcons(name, count);
      expect(s).toHaveLength(count);
      expect(new Set(s).size).toBe(count);
      expect(s.every((k) => k !== 'unknown' && isHabitIcon(k))).toBe(true);
    }
  }
});

it('recognises only curated keys', () => {
  expect(isHabitIcon('book-open')).toBe(true);
  expect(isHabitIcon('unknown')).toBe(true);
  expect(isHabitIcon('📚')).toBe(false);
});
