/** Curated lucide icon names a habit can wear (kebab-case lucide names). */
export const HABIT_ICON_KEYS = [
  'book-open',
  'pen-line',
  'graduation-cap',
  'languages',
  'brain',
  'dumbbell',
  'footprints',
  'bike',
  'waves',
  'mountain',
  'heart-pulse',
  'droplet',
  'apple',
  'salad',
  'utensils',
  'coffee',
  'wine',
  'beer',
  'cigarette',
  'pill',
  'moon',
  'bed',
  'sun',
  'smile',
  'music',
  'guitar',
  'palette',
  'code',
  'smartphone',
  'tv',
  'gamepad-2',
  'piggy-bank',
  'wallet',
  'coins',
  'shopping-cart',
  'leaf',
  'sprout',
  'flower-2',
  'dog',
  'house',
  'sparkles',
  'timer',
] as const;

/** Stored for habits whose icon is not set or not recognised. */
export const UNKNOWN_ICON = 'unknown';

export type HabitIconKey = (typeof HABIT_ICON_KEYS)[number] | typeof UNKNOWN_ICON;

export function isHabitIcon(key: string): key is HabitIconKey {
  return key === UNKNOWN_ICON || (HABIT_ICON_KEYS as readonly string[]).includes(key);
}

type Rule = { words: readonly string[]; icons: readonly HabitIconKey[] };

/** Keyword rules, matched against the lower-cased name in this order. */
const RULES: readonly Rule[] = [
  { words: ['water', 'hydrat'], icons: ['droplet'] },
  { words: ['read', 'book', 'study'], icons: ['book-open', 'graduation-cap'] },
  { words: ['gym', 'lift', 'push'], icons: ['dumbbell'] },
  { words: ['run', 'walk', 'step'], icons: ['footprints'] },
  { words: ['wine', 'drink', 'alcohol'], icons: ['wine', 'beer'] },
  { words: ['smok', 'cigar'], icons: ['cigarette'] },
  { words: ['save', 'money', 'spend'], icons: ['piggy-bank', 'wallet', 'coins'] },
  { words: ['sleep', 'bed'], icons: ['moon', 'bed'] },
  { words: ['meditat', 'calm'], icons: ['flower-2', 'brain'] },
  { words: ['floss', 'teeth'], icons: ['smile'] },
  { words: ['code'], icons: ['code'] },
  { words: ['phone', 'scroll', 'social'], icons: ['smartphone'] },
];

const DEFAULTS: readonly HabitIconKey[] = [
  'book-open',
  'dumbbell',
  'footprints',
  'droplet',
  'piggy-bank',
  'moon',
  'apple',
  'wine',
];

/** Icons to offer for a habit name: keyword matches first, then the default row. */
export function suggestIcons(name: string, count = 6): HabitIconKey[] {
  const lower = name.toLowerCase();
  const out: HabitIconKey[] = [];
  const add = (k: HabitIconKey) => {
    if (out.length < count && !out.includes(k)) out.push(k);
  };
  for (const rule of RULES) {
    if (rule.words.some((w) => lower.includes(w))) rule.icons.forEach(add);
  }
  DEFAULTS.forEach(add);
  // Defaults cover 8; beyond that, top up from the full set so the length holds.
  (HABIT_ICON_KEYS as readonly HabitIconKey[]).forEach(add);
  return out;
}
