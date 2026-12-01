import type { TFunction } from 'i18next';
import { addDays, type HabitState } from '@/domain/engine';
import type { Decision, Habit, ISODate } from '@/domain/types';
import { journeySummary } from '@/features/moments/momentsModel';
import { formatAmount, formatAmountUnit, formatISODate } from '@/lib/format';
import type { AppSettings } from '@/state/store';

/** "6 → 30 min · Nov 5 – Feb 1 · 88 days": where a finished habit began and ended. */
export function journeyText(
  habit: Habit,
  state: HabitState,
  currency: AppSettings['currency'],
  t: TFunction,
  completedOn?: ISODate,
): string {
  const fmt = (value: number): string => formatAmount(value, state.measure, currency);
  const j = journeySummary(habit, state, completedOn);
  const final = state.kind === 'fixed' ? (state.finalTotal ?? j.finalTarget) : j.finalTarget;
  const day = { month: 'short', day: 'numeric' } as const;
  return t('completed.journey', {
    // The unit is said once, after the final amount.
    start: state.measure === 'minutes' ? String(j.startTarget) : fmt(j.startTarget),
    final: formatAmountUnit(final, state.measure, currency, habit.unit, t, habit.unitOne),
    from: formatISODate(j.startedOn, day),
    to: formatISODate(addDays(j.startedOn, j.days - 1), day),
    count: j.days,
  });
}

/** The day of the latest decision of a type, if there is one. */
function lastOf(decisions: Decision[], type: Decision['type']): ISODate | undefined {
  return decisions
    .filter((d) => d.type === type)
    .map((d) => d.at)
    .sort()
    .pop();
}

/** When the habit was last marked completed, if it was. */
export function completedOnOf(decisions: Decision[]): ISODate | undefined {
  return lastOf(decisions, 'completed');
}

/**
 * The day a habit went onto the shelf: its last `completed` (finished tab) or `archived` decision,
 * else the day it was created.
 */
export function shelvedOn(
  habit: Habit,
  decisions: Decision[],
  tab: 'finished' | 'archived',
): ISODate {
  return lastOf(decisions, tab === 'finished' ? 'completed' : 'archived') ?? habit.createdOn;
}

/** Groups shelf habits by year, newest year first and newest day first inside; ties keep the given order. */
export function shelfYears(
  items: { id: string; on: ISODate }[],
): { year: number; ids: string[] }[] {
  const sorted = items
    .map((item, index) => ({ ...item, index }))
    .sort((a, b) => b.on.localeCompare(a.on) || a.index - b.index);
  const years: { year: number; ids: string[] }[] = [];
  for (const { id, on } of sorted) {
    const year = Number(on.slice(0, 4));
    const last = years[years.length - 1];
    if (last?.year === year) last.ids.push(id);
    else years.push({ year, ids: [id] });
  }
  return years;
}
