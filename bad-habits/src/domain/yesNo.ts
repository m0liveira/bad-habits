import { compareISO, periodRangeFor } from './engine';
import type { Habit, ISODate, LogEntry } from './types';

/** The logs dated in the period (day, week or month) that holds `date`. */
export function periodLogs(
  habit: Pick<Habit, 'period' | 'weekStart'>,
  logs: readonly LogEntry[],
  date: ISODate,
): LogEntry[] {
  const { start, end } = periodRangeFor(date, habit.period, habit.weekStart);
  return logs.filter((l) => compareISO(l.date, start) >= 0 && compareISO(l.date, end) <= 0);
}
