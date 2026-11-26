import type { TFunction } from 'i18next';
import { addDays, type HabitState } from '@/domain/engine';
import type { Habit } from '@/domain/types';
import { formatISO } from '@/features/home/homeModel';
import { journeySummary } from '@/features/moments/momentsModel';
import { formatAmount } from '@/lib/format';
import type { AppSettings } from '@/state/store';

/** "6 → 30 min · Nov 5 – Feb 1 · 88 days": where a finished habit began and ended. */
export function journeyText(
  habit: Habit,
  state: HabitState,
  currency: AppSettings['currency'],
  t: TFunction,
): string {
  const j = journeySummary(habit, state);
  const final = state.kind === 'fixed' ? (state.finalTotal ?? j.finalTarget) : j.finalTarget;
  const day = { month: 'short', day: 'numeric' } as const;
  return t('completed.journey', {
    // The unit is said once, after the final amount.
    start: state.measure === 'minutes' ? String(j.startTarget) : fmt(j.startTarget),
    final: fmt(final),
    from: formatISO(j.startedOn, day),
    to: formatISO(addDays(j.startedOn, j.days - 1), day),
    days: j.days,
  });

  function fmt(value: number): string {
    return formatAmount(value, state.measure, currency);
  }
}
