import {
  DEFAULT_START_PERCENT,
  FINISH_THRESHOLD,
  LEVEL_UP_THRESHOLD,
  START_PERCENT_MAX,
  START_PERCENT_MIN,
  START_PERCENT_STEP,
  maxGoalValue,
} from './constants';
import { ladderFor } from './engine/ladder';
import { periodsLeft } from './engine/streak';
import { UNKNOWN_ICON } from './icons';
import type { Kind, Measure, Period, Revision } from './types';

export interface HabitDraft {
  name: string;
  /** A key from `HABIT_ICON_KEYS`; `UNKNOWN_ICON` (the "?") is a valid choice and the default. */
  icon: string;
  /** What a count habit counts, like "pages"; ignored for other measures. */
  unit: string;
  /** One of what a count habit counts, like "page"; ignored for other measures. */
  unitOne: string;
  why: string;
  identity: string;
  kind: Kind;
  measure: Measure;
  period: Period;
  finalGoal?: number; // build_up
  startPercent?: number; // build_up
  /** build_up: the first level carried over from a level up; when set, startPercent is unused. */
  startTarget?: number;
  baseline?: number; // cut_down
  limit?: number; // cut_down
  target?: number; // fixed
  endless?: boolean; // fixed
  finalTotal?: number; // fixed
  reminder: { enabled: boolean; time: string; daysMask: number; whenWhere: string };
}

export type DraftErrorKey =
  | 'nameRequired'
  | 'nameTooLong'
  | 'unitRequired'
  | 'unitOneRequired'
  | 'unitTooLong'
  | 'comboNotAllowed'
  | 'goalPositive'
  | 'startPercentRange'
  | 'baselineAboveLimit'
  | 'limitNonNegative'
  | 'targetPositive'
  | 'finalTotalAboveTarget'
  | 'timeInvalid'
  | 'goalTooLarge'
  | 'textTooLong';

export type DraftErrors = Partial<
  Record<keyof HabitDraft | 'reminder.time' | 'reminder.whenWhere', DraftErrorKey>
>;

export const NAME_MAX_LENGTH = 40;
/** The longest why, identity or when/where; the backup import accepts far more (20,000). */
export const LONG_TEXT_MAX_LENGTH = 2000;
export const UNIT_MAX_LENGTH = 20;
const WEEKS_PER_MONTH = 4.345;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** True for a 24-hour `HH:mm` time. */
export const isValidTime = (time: string): boolean => TIME_PATTERN.test(time);

export const emptyDraft: HabitDraft = {
  name: '',
  icon: UNKNOWN_ICON,
  unit: '',
  unitOne: '',
  why: '',
  identity: '',
  kind: 'build_up',
  measure: 'minutes',
  period: 'day',
  startPercent: DEFAULT_START_PERCENT,
  reminder: { enabled: false, time: '21:00', daysMask: 0b1111111, whenWhere: '' },
};

export function allowedMeasures(kind: Kind): Measure[] {
  return kind === 'fixed' ? ['check', 'count', 'minutes', 'money'] : ['count', 'minutes', 'money'];
}

/** Every measure fits every period, a yes/no included ("once a week"). */
export const PERIODS: readonly Period[] = ['day', 'week', 'month'];

function isPositive(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value) && value > 0;
}

export function validateDraft(d: HabitDraft): DraftErrors {
  const errors: DraftErrors = {};
  const name = d.name.trim();
  if (name.length === 0) errors.name = 'nameRequired';
  else if (name.length > NAME_MAX_LENGTH) errors.name = 'nameTooLong';

  if (d.measure === 'count') {
    for (const field of ['unit', 'unitOne'] as const) {
      const unit = d[field].trim();
      if (unit.length === 0) errors[field] = field === 'unit' ? 'unitRequired' : 'unitOneRequired';
      else if (unit.length > UNIT_MAX_LENGTH) errors[field] = 'unitTooLong';
    }
  }

  if (!allowedMeasures(d.kind).includes(d.measure)) errors.measure = 'comboNotAllowed';
  else if (!PERIODS.includes(d.period)) errors.period = 'comboNotAllowed';

  if (d.kind === 'build_up') {
    if (!isPositive(d.finalGoal)) errors.finalGoal = 'goalPositive';
    const percent = d.startPercent ?? DEFAULT_START_PERCENT;
    const onStep = (percent - START_PERCENT_MIN) % START_PERCENT_STEP === 0;
    if (percent < START_PERCENT_MIN || percent > START_PERCENT_MAX || !onStep) {
      errors.startPercent = 'startPercentRange';
    }
  } else if (d.kind === 'cut_down') {
    if (d.limit === undefined || !Number.isFinite(d.limit) || d.limit < 0) {
      errors.limit = 'limitNonNegative';
    }
    if (!isPositive(d.baseline) || (errors.limit === undefined && d.baseline <= (d.limit ?? 0))) {
      errors.baseline = 'baselineAboveLimit';
    }
  } else if (d.measure !== 'check') {
    // A yes/no habit has no goal to type: it is once per period, saved by draftToRevisionFields.
    if (!isPositive(d.target)) errors.target = 'targetPositive';
    else if (!d.endless && d.finalTotal !== undefined && d.finalTotal < d.target) {
      errors.finalTotal = 'finalTotalAboveTarget';
    }
  }

  if (d.measure !== 'check') {
    const max = maxGoalValue(d.measure, d.period);
    for (const field of ['finalGoal', 'baseline', 'limit', 'target', 'finalTotal'] as const) {
      const value = d[field];
      if (errors[field] === undefined && value !== undefined && value > max) {
        errors[field] = 'goalTooLarge';
      }
    }
  }

  if (d.why.trim().length > LONG_TEXT_MAX_LENGTH) errors.why = 'textTooLong';
  if (d.identity.trim().length > LONG_TEXT_MAX_LENGTH) errors.identity = 'textTooLong';
  if (d.reminder.whenWhere.trim().length > LONG_TEXT_MAX_LENGTH) {
    errors['reminder.whenWhere'] = 'textTooLong';
  }

  if (!isValidTime(d.reminder.time)) errors['reminder.time'] = 'timeInvalid';
  return errors;
}

/** Revision fields for the draft's kind; fields of other kinds are null. */
export function draftToRevisionFields(
  d: HabitDraft,
): Omit<Revision, 'id' | 'habitId' | 'effectiveFrom' | 'startTarget'> {
  const buildUp = d.kind === 'build_up';
  const cutDown = d.kind === 'cut_down';
  const fixed = d.kind === 'fixed';
  if (fixed && d.measure === 'check') {
    return {
      finalGoal: null,
      startPercent: null,
      baseline: null,
      limit: null,
      target: 1,
      finalTotal: null,
      endless: true,
    };
  }
  const finalTotal = fixed && !d.endless ? (d.finalTotal ?? null) : null;
  return {
    finalGoal: buildUp ? (d.finalGoal ?? null) : null,
    startPercent: buildUp ? (d.startPercent ?? DEFAULT_START_PERCENT) : null,
    baseline: cutDown ? (d.baseline ?? null) : null,
    limit: cutDown ? (d.limit ?? null) : null,
    target: fixed ? (d.target ?? null) : null,
    finalTotal,
    endless: fixed && finalTotal === null,
  };
}

/** Rough weeks for a number of periods; any work at all reads as at least one week. */
function periodsToWeeks(periods: number, period: Period): number {
  const weeks =
    period === 'day' ? periods / 7 : period === 'week' ? periods : periods * WEEKS_PER_MONTH;
  return periods > 0 ? Math.max(1, Math.round(weeks)) : 0;
}

const PREVIEW_FIELDS: (keyof HabitDraft)[] = [
  'measure',
  'period',
  'finalGoal',
  'startPercent',
  'baseline',
  'limit',
  'target',
  'finalTotal',
];

/** Ladder, level-up cadence and rough duration, or null while the draft is too incomplete. */
export function previewFor(
  d: HabitDraft,
): { ladder: number[]; levelUpEvery: number; estimatedWeeks: number } | null {
  const errors = validateDraft(d);
  if (PREVIEW_FIELDS.some((field) => errors[field] !== undefined)) return null;

  const fields = draftToRevisionFields(d);
  if (d.kind === 'fixed') {
    if (fields.finalTotal === null || fields.target === null) return null;
    const periods = periodsLeft(fields.finalTotal, fields.target);
    return {
      ladder: [fields.target],
      levelUpEvery: 0,
      estimatedWeeks: periodsToWeeks(periods, d.period),
    };
  }

  const revision: Revision = {
    ...fields,
    id: '',
    habitId: '',
    effectiveFrom: '',
    startTarget: d.kind === 'build_up' ? (d.startTarget ?? null) : null,
  };
  const ladder = ladderFor(d.kind, d.measure, revision);
  const periods = (ladder.length - 1) * LEVEL_UP_THRESHOLD[d.period] + FINISH_THRESHOLD[d.period];
  return {
    ladder,
    levelUpEvery: LEVEL_UP_THRESHOLD[d.period],
    estimatedWeeks: periodsToWeeks(periods, d.period),
  };
}

/** The parts of "I will <action> at <time> <when/where>", or null when the reminder is off. */
export function implementationIntention(
  d: HabitDraft,
): { action: string; time: string; whenWhere: string | null } | null {
  if (!d.reminder.enabled) return null;
  const whenWhere = d.reminder.whenWhere.trim();
  return {
    action: d.name.trim().toLowerCase(),
    time: d.reminder.time,
    whenWhere: whenWhere.length > 0 ? whenWhere : null,
  };
}
