import { addDays, compareISO } from './periods';
import type { Decision, Habit, ISODate, Kind, LogEntry, PeriodRange } from '../types';

export type PeriodResult = 'good' | 'miss' | 'in_progress' | 'warmup' | 'skipped';

export function sumLogs(logs: LogEntry[], range: PeriodRange): number {
  let total = 0;
  for (const log of logs) {
    if (compareISO(log.date, range.start) >= 0 && compareISO(log.date, range.end) <= 0) {
      total += log.value;
    }
  }
  return total;
}

export function judgePeriod(a: {
  kind: Kind;
  total: number;
  target: number;
  closed: boolean;
}): 'good' | 'miss' | 'in_progress' {
  if (a.kind === 'cut_down') {
    if (a.total > a.target) return 'miss';
    return a.closed ? 'good' : 'in_progress';
  }
  if (a.total >= a.target) return 'good';
  return a.closed ? 'miss' : 'in_progress';
}

export interface StatusWindows {
  // Archived windows are [from, to): `to` is the restore date, exclusive; null = still archived.
  archived: { from: ISODate; to: ISODate | null }[];
  completedOn: ISODate | null;
  restoredOn: ISODate[];
}

export function statusWindows(decisions: Decision[]): StatusWindows {
  // Same-day decisions replay in insertion order; equal seqs fall back to archive first.
  const typeOrder = (d: Decision): number => (d.type === 'archived' ? 0 : 1);
  const sorted = [...decisions].sort(
    (a, b) => compareISO(a.at, b.at) || a.seq - b.seq || typeOrder(a) - typeOrder(b),
  );
  const archived: StatusWindows['archived'] = [];
  const restoredOn: ISODate[] = [];
  let completedOn: ISODate | null = null;
  let open: { from: ISODate; to: ISODate | null } | null = null;
  for (const d of sorted) {
    if (d.type === 'archived') {
      if (!open) {
        open = { from: d.at, to: null };
        archived.push(open);
      }
    } else if (d.type === 'restored') {
      restoredOn.push(d.at);
      if (open) {
        open.to = d.at;
        open = null;
      }
    } else if (d.type === 'completed') {
      completedOn = d.at;
    }
  }
  // A same-day archive and restore leaves an empty window [d, d); drop it.
  return { archived: archived.filter((w) => w.to !== w.from), completedOn, restoredOn };
}

export function classifyPeriod(a: {
  range: PeriodRange;
  habit: Habit;
  windows: StatusWindows;
  today: ISODate; // unused here; kept for the API contract (Task 7 passes it)
}): 'skipped' | 'warmup' | 'normal' {
  const { range, habit, windows } = a;
  const skipped = windows.archived.some((w) => {
    if (compareISO(range.end, w.from) < 0) return false;
    return w.to === null || compareISO(range.start, addDays(w.to, -1)) <= 0;
  });
  if (skipped) return 'skipped';
  const createdMidPeriod = habit.period !== 'day' && compareISO(habit.createdOn, range.start) > 0;
  const restoredInside = windows.restoredOn.some(
    (r) => compareISO(r, range.start) >= 0 && compareISO(r, range.end) <= 0,
  );
  return createdMidPeriod || restoredInside ? 'warmup' : 'normal';
}
