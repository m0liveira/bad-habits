import type { TFunction } from 'i18next';
import type { HabitState } from '@/domain/engine';
import type { ISODate } from '@/domain/types';
import { formatAmount } from '@/lib/format';
import type { AppSettings } from '@/state/store';

/** Misses in a row at the end of the closed history; warm-up and skipped periods don't break it. */
function trailingMisses(state: HabitState, today: ISODate): number {
  let misses = 0;
  for (let i = state.periods.length - 1; i >= 0; i--) {
    const p = state.periods[i];
    if (p.range.end >= today) continue;
    if (p.result === 'good') break;
    if (p.result === 'miss') misses++;
  }
  return misses;
}

/**
 * The kind note shown on Detail after a missed period, or null when the last judged period
 * was good. One miss keeps the streak alive; more is a fresh start (on the same level for
 * leveled habits, a new streak for fixed ones); a level drop names the new target.
 */
export function missNote(
  state: HabitState,
  today: ISODate,
  t: TFunction,
  currency: AppSettings['currency'],
): string | null {
  const misses = trailingMisses(state, today);
  if (misses === 0) return null;
  const context = state.period === 'day' ? undefined : state.period;
  if (misses === 1) return t('moments.afterMiss', { context });
  if (state.kind === 'fixed') return t('moments.streakReset', { context });
  const lastClosed = state.periods.filter((p) => p.range.end < today).at(-1);
  if (lastClosed?.event === 'level_down') {
    return t('moments.levelDrop', {
      target: formatAmount(state.currentTarget, state.measure, currency),
    });
  }
  return t('moments.counterReset', { context });
}
