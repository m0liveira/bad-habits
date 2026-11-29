import type { Measure, Period } from './types';

export const LEVEL_UP_THRESHOLD: Record<Period, number> = { day: 14, week: 4, month: 2 };
export const FINISH_THRESHOLD: Record<Period, number> = { day: 28, week: 8, month: 4 };
export const STEP_RATIO = 0.2;
export const DEFAULT_START_PERCENT = 20;
export const START_PERCENT_MIN = 10;
export const START_PERCENT_MAX = 100;
export const START_PERCENT_STEP = 10;
export const ROUNDING_UNIT: Record<Measure, number> = {
  check: 1,
  count: 1,
  minutes: 1,
  money: 500,
};
export const SCHEMA_VERSION = 1;

/** The largest single log entry per measure, in storage units (money in cents: 1,000,000). */
export const MAX_LOG_VALUE: Record<Measure, number> = {
  check: 1,
  count: 999,
  minutes: 1440,
  money: 100_000_000,
};

const DAYS_IN_PERIOD: Record<Period, number> = { day: 1, week: 7, month: 31 };

/**
 * The largest goal, target, baseline or total. It matches the log cap, except that minutes scale
 * with the period, so "30 hours a month" stays possible.
 */
export function maxGoalValue(measure: Measure, period: Period): number {
  return measure === 'minutes'
    ? MAX_LOG_VALUE.minutes * DAYS_IN_PERIOD[period]
    : MAX_LOG_VALUE[measure];
}
