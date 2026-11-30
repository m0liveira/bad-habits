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

/** When the habit was last marked completed, if it was. */
export function completedOnOf(decisions: Decision[]): ISODate | undefined {
  return decisions
    .filter((d) => d.type === 'completed')
    .map((d) => d.at)
    .sort()
    .pop();
}
