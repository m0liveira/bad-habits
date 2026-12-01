import {
  addDays,
  compareISO,
  dayOfWeek,
  periodRangeFor,
  type HabitState,
  type PeriodSummary,
} from '@/domain/engine';
import type { Habit, ISODate, LogEntry, Weekday } from '@/domain/types';

export type DayCellState = 'hit' | 'miss' | 'levelUp' | 'muted' | 'future' | 'empty' | 'plain';

export interface DayCell {
  date: ISODate | null;
  label: string;
  state: DayCellState;
  isToday: boolean;
  hasLogs: boolean;
  /** A yes/no mark of a weekly or monthly habit: drawn as a check on the day it was logged. */
  checked: boolean;
  tappable: boolean;
}

type Result = 'good' | 'miss' | null;

export interface CalendarMonth {
  year: number;
  month: number;
  weeks: { cells: DayCell[]; rowResult?: Result }[];
  monthResult?: Result;
}

const pad = (n: number): string => String(n).padStart(2, '0');

const EMPTY: DayCell = {
  date: null,
  label: '',
  state: 'empty',
  isToday: false,
  hasLogs: false,
  checked: false,
  tappable: false,
};

function resultOf(summary: PeriodSummary | undefined): Result {
  if (summary?.result === 'good') return 'good';
  if (summary?.result === 'miss') return 'miss';
  return null;
}

/**
 * One month as week rows starting on `weekStart`. Daily habits colour each day from its period
 * summary; weekly and monthly habits dot the days with logs and report the row or month result.
 */
export function buildCalendarMonth(a: {
  year: number;
  month: number;
  habit: Habit;
  state: HabitState;
  logs: LogEntry[];
  today: ISODate;
  weekStart: Weekday;
}): CalendarMonth {
  const { habit, state, today } = a;
  const first: ISODate = `${a.year}-${pad(a.month)}-01`;
  const daysInMonth = new Date(Date.UTC(a.year, a.month, 0)).getUTCDate();
  const offset = (dayOfWeek(first) - a.weekStart + 7) % 7;
  const logged = new Set(a.logs.map((l) => l.date));
  const summaries = new Map(state.periods.map((p) => [p.range.start, p]));
  const summaryOn = (d: ISODate) =>
    summaries.get(periodRangeFor(d, habit.period, habit.weekStart).start);

  const cellFor = (date: ISODate, day: number): DayCell => {
    const hasLogs = logged.has(date);
    const base = {
      date,
      label: String(day),
      isToday: date === today,
      hasLogs,
      checked: hasLogs && habit.measure === 'check' && habit.period !== 'day',
    };
    if (compareISO(date, today) > 0) return { ...base, state: 'future', tappable: false };
    const summary = summaryOn(date);
    if (compareISO(date, habit.createdOn) < 0 || !summary) {
      return { ...base, state: 'muted', tappable: false };
    }
    if (summary.result === 'warmup' || summary.result === 'skipped') {
      return { ...base, state: 'muted', tappable: true };
    }
    if (habit.period !== 'day') return { ...base, state: 'plain', tappable: true };
    const cellState: DayCellState =
      summary.result === 'good'
        ? summary.event === 'level_up'
          ? 'levelUp'
          : 'hit'
        : summary.result === 'miss'
          ? 'miss'
          : 'plain';
    return { ...base, state: cellState, tappable: true };
  };

  const cells: DayCell[] = [];
  const total = Math.ceil((offset + daysInMonth) / 7) * 7;
  for (let i = 0; i < total; i++) {
    const day = i - offset + 1;
    cells.push(day < 1 || day > daysInMonth ? EMPTY : cellFor(addDays(first, day - 1), day));
  }

  const weeks: CalendarMonth['weeks'] = [];
  for (let i = 0; i < total; i += 7) {
    const row = cells.slice(i, i + 7);
    const firstDate = row.find((c) => c.date !== null)?.date;
    weeks.push(
      habit.period === 'week' && firstDate
        ? { cells: row, rowResult: resultOf(summaryOn(firstDate)) }
        : { cells: row },
    );
  }
  return {
    year: a.year,
    month: a.month,
    weeks,
    ...(habit.period === 'month' ? { monthResult: resultOf(summaryOn(first)) } : {}),
  };
}
