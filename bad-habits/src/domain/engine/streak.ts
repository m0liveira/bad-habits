import { compareISO } from './periods';
import type { PeriodResult } from './periodResults';
import type { ISODate, LogEntry } from '../types';

export interface StreakState {
  current: number;
  best: number;
  consecutiveMisses: number;
}

export const initialStreak: StreakState = { current: 0, best: 0, consecutiveMisses: 0 };

// A single miss pauses the streak; a second miss in a row resets it. Best never decreases.
export function stepStreak(s: StreakState, result: PeriodResult): StreakState {
  if (result === 'good') {
    const current = s.current + 1;
    return { current, best: Math.max(s.best, current), consecutiveMisses: 0 };
  }
  if (result === 'miss') {
    const consecutiveMisses = s.consecutiveMisses + 1;
    return { ...s, current: consecutiveMisses >= 2 ? 0 : s.current, consecutiveMisses };
  }
  return s;
}

/** The sum of the logs dated up to `upTo`, from `from` on when given (both included). */
export function cumulativeTotal(logs: LogEntry[], upTo: ISODate, from?: ISODate): number {
  let total = 0;
  for (const log of logs) {
    const started = from === undefined || compareISO(log.date, from) >= 0;
    if (started && compareISO(log.date, upTo) <= 0) total += log.value;
  }
  return total;
}

export function periodsLeft(remaining: number, targetPerPeriod: number): number {
  if (targetPerPeriod <= 0) throw new RangeError('targetPerPeriod must be positive');
  return Math.max(0, Math.ceil(remaining / targetPerPeriod));
}
