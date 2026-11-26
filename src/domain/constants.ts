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
