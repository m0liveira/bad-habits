export type ISODate = string; // 'YYYY-MM-DD', local calendar date
export type Kind = 'build_up' | 'cut_down' | 'fixed';
export type Measure = 'check' | 'count' | 'minutes' | 'money';
export type Period = 'day' | 'week' | 'month';
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday, 1 = Monday
export type HabitStatus = 'active' | 'completed' | 'archived';

export interface Habit {
  id: string;
  name: string;
  /** A key from `HABIT_ICON_KEYS`; `UNKNOWN_ICON` (the "?") is a choice too, and the default. */
  icon: string;
  /** What a count habit counts, like "pages"; null for other measures. */
  unit: string | null;
  /** One of what a count habit counts, like "page"; null derives it from `unit`. */
  unitOne: string | null;
  kind: Kind;
  measure: Measure;
  period: Period;
  weekStart: Weekday;
  why: string | null;
  identity: string | null;
  createdOn: ISODate;
  status: HabitStatus;
  sortOrder: number;
}

export interface Revision {
  id: string;
  habitId: string;
  effectiveFrom: ISODate;
  // build_up
  finalGoal: number | null;
  startPercent: number | null;
  startTarget: number | null;
  // cut_down
  baseline: number | null;
  limit: number | null;
  // fixed
  target: number | null;
  finalTotal: number | null;
  endless: boolean;
}

export interface LogEntry {
  id: string;
  habitId: string;
  date: ISODate;
  value: number;
  createdAt: string;
}

export type DecisionType =
  'level_up_goal' | 'keep_guarding' | 'completed' | 'archived' | 'restored';
export type DecisionPayload = { newFinalGoal?: number; newFinalTotal?: number } | null;

export interface Decision {
  id: string;
  habitId: string;
  type: DecisionType;
  at: ISODate;
  payload: DecisionPayload;
  /** Insertion order within the habit, so same-day decisions replay in the order they were made. */
  seq: number;
}

export interface Reminder {
  habitId: string;
  enabled: boolean;
  time: string; // 'HH:mm'
  daysMask: number; // bit 0 = Sunday
  whenWhere: string | null;
}

export interface PeriodRange {
  start: ISODate;
  end: ISODate; // inclusive
}
