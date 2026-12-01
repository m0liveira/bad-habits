import type { TFunction } from 'i18next';
import { revisionInEffect, type HabitState } from '@/domain/engine';
import type { Habit, ISODate, LogEntry, Revision } from '@/domain/types';
import { formatAmount, formatISODate, groupNumber, unitName } from '@/lib/format';
import type { AppSettings } from '@/state/store';

export interface TotalModel {
  value: string;
  caption: string;
}

/** An amount with thousands separators and the measure's own unit ("1,500 min", "€5,000", "1,200"). */
function amountText(value: number, habit: Habit, currency: AppSettings['currency']): string {
  if (habit.measure === 'money') return formatAmount(value, 'money', currency);
  const grouped = groupNumber(value);
  return habit.measure === 'minutes' ? `${grouped} min` : grouped;
}

/** What a cut-down habit left out: the sum, over its closed and counted periods, of baseline minus total. */
function avoided(a: { state: HabitState; revisions: Revision[] }): number {
  let sum = 0;
  // The last period holds min(today, completedOn), so it is still open; every earlier one is closed.
  // (A cut-down total over target reads as a miss even while open, so the result can't tell.)
  for (const period of a.state.periods.slice(0, -1)) {
    // Warm-up and paused (skipped) periods are not judged, so they count for nothing.
    if (period.result !== 'good' && period.result !== 'miss') continue;
    const baseline = revisionInEffect(a.revisions, period.range.start).baseline ?? 0;
    sum += Math.max(0, baseline - period.total);
  }
  return sum;
}

function avoidedValue(
  sum: number,
  habit: Habit,
  currency: AppSettings['currency'],
  t: TFunction,
): string {
  if (habit.measure === 'money') {
    return t('detail.avoidedMoney', { amount: formatAmount(sum, 'money', currency) });
  }
  if (habit.measure === 'minutes')
    return t('detail.avoidedLess', { amount: amountText(sum, habit, currency) });
  const fewer = t('detail.avoidedFewer', { amount: groupNumber(sum) });
  const unit = unitName(sum, habit.unit, habit.unitOne);
  return unit ? t('common.amountWithUnit', { amount: fewer, unit }) : fewer;
}

/**
 * Detail's total card: the whole life of the habit, every journey. Build up and fixed habits show
 * all that was logged, since the first day; cut-down ones show what was avoided against the
 * starting amount. Null when there is nothing to show yet.
 * `today` only decides whether the caption names a year (the habit's start year is not this one).
 */
export function totalModel(a: {
  habit: Habit;
  state: HabitState;
  revisions: Revision[];
  logs: LogEntry[];
  currency: AppSettings['currency'];
  t: TFunction;
  today: ISODate;
}): TotalModel | null {
  const { habit, currency, t } = a;
  if (habit.kind === 'cut_down') {
    const sum = avoided(a);
    if (sum <= 0) return null;
    return { value: avoidedValue(sum, habit, currency, t), caption: t('detail.avoidedCaption') };
  }

  const sum = a.logs.reduce((n, l) => n + l.value, 0);
  if (sum <= 0) return null;
  const value =
    habit.measure === 'check'
      ? t('detail.totalTimes', { count: sum, value: groupNumber(sum) })
      : habit.measure === 'count'
        ? (() => {
            const unit = unitName(sum, habit.unit, habit.unitOne);
            const amount = groupNumber(sum);
            return unit ? t('common.amountWithUnit', { amount, unit }) : amount;
          })()
        : amountText(sum, habit, currency);

  const sameYear = habit.createdOn.slice(0, 4) === a.today.slice(0, 4);
  const date = formatISODate(
    habit.createdOn,
    sameYear
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' },
  );
  return { value, caption: t('detail.totalSince', { date }) };
}
