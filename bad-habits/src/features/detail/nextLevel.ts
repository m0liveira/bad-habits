import type { TFunction } from 'i18next';
import type { HabitState } from '@/domain/engine';
import type { ISODate } from '@/domain/types';
import { formatAmountUnit } from '@/lib/format';
import type { AppSettings } from '@/state/store';

const UNIT_KEYS = {
  day: 'detail.meterDay',
  week: 'detail.meterWeek',
  month: 'detail.meterMonth',
} as const;

const WHEN_KEYS = {
  day: 'detail.whenDay',
  week: 'detail.whenWeek',
  month: 'detail.whenMonth',
} as const;

/**
 * Misses in a row at the end of the current journey's closed periods, the ones the counter knows;
 * warm-up and skipped periods don't break it.
 */
function trailingMisses(state: HabitState, today: ISODate): number {
  let misses = 0;
  for (let i = state.journeyPeriods.length - 1; i >= 0; i--) {
    const p = state.journeyPeriods[i];
    if (p.range.end >= today) continue;
    if (p.result === 'good') break;
    if (p.result === 'miss') misses++;
  }
  return misses;
}

/**
 * The plain sentence under the next-level bar of a levelled habit. In priority order: a level
 * just dropped names the new target; a counter just reset is a fresh start; a used miss says
 * the open period counts; otherwise how many good periods move up (for cut down: step the
 * limit down) or finish, and that one miss won't reset this.
 */
export function nextLevelSentence(
  s: HabitState,
  today: ISODate,
  t: TFunction,
  currency: AppSettings['currency'],
  countUnit?: string | null,
  countUnitOne?: string | null,
): string {
  const amount = (n: number): string =>
    formatAmountUnit(n, s.measure, currency, countUnit, t, countUnitOne);
  const misses = trailingMisses(s, today);
  const context = s.period === 'day' ? undefined : s.period;
  if (misses >= 2) {
    const lastClosed = s.journeyPeriods.filter((p) => p.range.end < today).at(-1);
    if (lastClosed?.event === 'level_down') {
      return t('moments.levelDrop', {
        target: amount(s.currentTarget),
      });
    }
    return t('moments.counterReset', { context });
  }
  const n = s.counterGoal - s.counter;
  if (s.finishReached || n <= 0) return t('detail.goalReached');
  const unit = t(UNIT_KEYS[s.period], { count: n });
  const isLast = s.levelIndex >= s.ladder.length - 1;
  const target = isLast ? '' : amount(s.ladder[s.levelIndex + 1]);
  if (misses === 1) {
    const when = t(WHEN_KEYS[s.period]);
    return isLast
      ? t('detail.missUsedFinish', { when, n, unit })
      : t('detail.missUsedNext', { when, n, unit, target });
  }
  return isLast
    ? t('detail.nextFinishIn', { n, unit })
    : t('detail.nextUp', {
        n,
        unit,
        target,
        single: t(UNIT_KEYS[s.period], { count: 1 }),
        // Cut down levels lower the limit, so "move up" would name a smaller number.
        context: s.kind === 'cut_down' ? 'cut_down' : undefined,
      });
}
