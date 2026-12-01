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
  // Windows the engine skips, [from, to): `to` is the restore date, exclusive; null = still
  // archived. Holds the archived stretches and the completed ones a restart ended.
  archived: { from: ISODate; to: ISODate | null }[];
  completedOn: ISODate | null; // null once restarted
  restoredOn: ISODate[];
  restartedOn: ISODate[]; // the restores that ended a completed stretch, in order
}

/** Decisions by date; same-day ones in insertion order. */
function inOrder(decisions: Decision[]): Decision[] {
  // Equal seqs fall back to archived, restored, then the rest, so a tie never reads as a restart.
  const typeOrder = (d: Decision): number =>
    d.type === 'archived' ? 0 : d.type === 'restored' ? 1 : 2;
  return [...decisions].sort(
    (a, b) => compareISO(a.at, b.at) || a.seq - b.seq || typeOrder(a) - typeOrder(b),
  );
}

function replay(decisions: Decision[]): { windows: StatusWindows; sinceRestart: Decision[] } {
  const sorted = inOrder(decisions);
  const archived: StatusWindows['archived'] = [];
  const restoredOn: ISODate[] = [];
  const restartedOn: ISODate[] = [];
  let sinceRestart = sorted;
  let completedOn: ISODate | null = null;
  let open: { from: ISODate; to: ISODate | null } | null = null;
  for (const [i, d] of sorted.entries()) {
    if (d.type === 'archived') {
      if (!open) {
        open = { from: d.at, to: null };
        archived.push(open);
      }
    } else if (d.type === 'restored') {
      restoredOn.push(d.at);
      if (completedOn !== null) {
        // A restart: the completed stretch becomes a gap, one with any archive it overlaps.
        if (!open) {
          open = { from: completedOn, to: null };
          archived.push(open);
        } else if (compareISO(completedOn, open.from) < 0) {
          open.from = completedOn;
        }
        completedOn = null;
        restartedOn.push(d.at);
        sinceRestart = sorted.slice(i + 1);
      }
      if (open) {
        open.to = d.at;
        open = null;
      }
    } else if (d.type === 'completed') {
      completedOn = d.at;
    }
  }
  return {
    windows: {
      // Same-day changes leave an empty window [d, d); drop it.
      archived: archived.filter((w) => w.to !== w.from),
      completedOn,
      restoredOn,
      restartedOn,
    },
    sinceRestart,
  };
}

export function statusWindows(decisions: Decision[]): StatusWindows {
  return replay(decisions).windows;
}

/** The decisions made after the latest restart, in order; all of them when there was none. */
export function decisionsSinceRestart(decisions: Decision[]): Decision[] {
  return replay(decisions).sinceRestart;
}

const holds = (range: PeriodRange, d: ISODate): boolean =>
  compareISO(d, range.start) >= 0 && compareISO(d, range.end) <= 0;

/** Whether a completed habit was restarted inside the period. */
export function holdsRestart(windows: StatusWindows, range: PeriodRange): boolean {
  return windows.restartedOn.some((d) => holds(range, d));
}

export function classifyPeriod(a: {
  range: PeriodRange;
  habit: Habit;
  windows: StatusWindows;
  today: ISODate; // unused here; kept for the API contract (Task 7 passes it)
}): 'skipped' | 'warmup' | 'normal' {
  const { range, habit, windows } = a;
  // A restart's period is a warm-up even when the gap it ends reaches into it.
  if (holdsRestart(windows, range)) return 'warmup';
  const skipped = windows.archived.some((w) => {
    if (compareISO(range.end, w.from) < 0) return false;
    return w.to === null || compareISO(range.start, addDays(w.to, -1)) <= 0;
  });
  if (skipped) return 'skipped';
  const createdMidPeriod = habit.period !== 'day' && compareISO(habit.createdOn, range.start) > 0;
  const restoredInside = windows.restoredOn.some((d) => holds(range, d));
  return createdMidPeriod || restoredInside ? 'warmup' : 'normal';
}
