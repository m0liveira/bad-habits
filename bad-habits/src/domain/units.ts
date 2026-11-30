import type { Habit } from './types';

/** The English rule for one of a unit: drops one trailing "s" ("pages" → "page", "class" stays). */
export function singularOf(unit: string): string {
  const word = unit.trim();
  return /[^s]s$/.test(word) ? word.slice(0, -1) : word;
}

/** The singular a draft of this habit starts with: the stored one, else the rule's. */
export function draftUnitOne(habit: Pick<Habit, 'unit' | 'unitOne'>): string {
  return habit.unitOne ?? singularOf(habit.unit ?? '');
}
