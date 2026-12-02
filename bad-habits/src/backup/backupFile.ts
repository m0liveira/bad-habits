import type { Repository } from '@/data/repository';
import {
  MAX_LOG_VALUE,
  START_PERCENT_MAX,
  START_PERCENT_MIN,
  maxGoalValue,
} from '@/domain/constants';
import { addDays, diffDays, statusWindows } from '@/domain/engine';
import type {
  Decision,
  Habit,
  ISODate,
  LogEntry,
  Measure,
  Period,
  Reminder,
  Revision,
} from '@/domain/types';
import { todayISO } from '@/lib/clock';
import { ackKey } from '@/state/acknowledgements';
import type { AppSettings } from '@/state/store';

/** Version of the backup file layout, independent of the database migrations. */
export const BACKUP_FORMAT = 1;
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
/** Phone bookkeeping: never exported, and kept as it is on the phone a backup is restored to. */
export const DEVICE_SETTING_KEYS: readonly string[] = [
  'notifications.handled',
  'notifications.askedOnFirstLaunch',
  'home.closedGroups',
  'onboarding.seen',
];
/** Bookkeeping keys that carry a suffix, such as `recap.autoShown.<year>`; kept like the above. */
export const DEVICE_SETTING_PREFIXES: readonly string[] = ['recap.autoShown.'];

/** Whether a setting is phone bookkeeping that a restore keeps as it is. */
export function isDeviceSettingKey(key: string): boolean {
  return (
    DEVICE_SETTING_KEYS.includes(key) || DEVICE_SETTING_PREFIXES.some((p) => key.startsWith(p))
  );
}

export interface BackupData {
  habits: Habit[];
  revisions: Revision[];
  reminders: Reminder[];
  logs: LogEntry[];
  decisions: Decision[];
  settings: Record<string, unknown>;
}

export interface BackupFile {
  app: 'bad-habits';
  format: number;
  exportedAt: string;
  data: BackupData;
}

export type ParseResult =
  | { ok: true; file: BackupFile; summary: { habits: number; entries: number; exportedAt: string } }
  | { ok: false; reason: 'invalid' | 'newer' | 'tooLarge' };

/** Every user choice saved under `settings.<key>`; the Record type fails to compile when one is missing. */
const APP_SETTING_KEYS = Object.keys({
  currency: true,
  weekStart: true,
  theme: true,
  eveningCheck: true,
} satisfies Record<keyof AppSettings, true>);

/**
 * Whether a backup carries this setting: a user choice, or the acknowledgements of a habit in the
 * backup. Every other key (device bookkeeping, stale or unknown keys) stays out of export and import.
 */
export function isIncludedSettingKey(key: string, habitIds: ReadonlySet<string>): boolean {
  if (key.startsWith('settings.')) return APP_SETTING_KEYS.includes(key.slice('settings.'.length));
  return key.startsWith('ack.') && habitIds.has(key.slice('ack.'.length));
}

/** The whole of the person's data, in the shapes `loadAll()` and `getSetting` return. */
export function snapshot(repo: Repository, exportedAt: Date): BackupFile {
  const bundles = repo.loadAll();
  const settings: Record<string, unknown> = {};
  const keys = [
    ...APP_SETTING_KEYS.map((key) => `settings.${key}`),
    ...bundles.map((b) => ackKey(b.habit.id)),
  ];
  for (const key of keys) {
    const value = repo.getSetting<unknown>(key);
    if (value !== undefined) settings[key] = value;
  }
  return {
    app: 'bad-habits',
    format: BACKUP_FORMAT,
    exportedAt: exportedAt.toISOString(),
    data: {
      habits: bundles.map((b) => b.habit),
      revisions: bundles.flatMap((b) => b.revisions),
      reminders: bundles.flatMap((b) => (b.reminder ? [b.reminder] : [])),
      logs: bundles.flatMap((b) => b.logs),
      decisions: bundles.flatMap((b) => b.decisions),
      settings,
    },
  };
}

/** A backup with nothing in it: restoring it deletes everything and resets the settings. */
export function emptyBackup(now: Date): BackupFile {
  return {
    app: 'bad-habits',
    format: BACKUP_FORMAT,
    exportedAt: now.toISOString(),
    data: { habits: [], revisions: [], reminders: [], logs: [], decisions: [], settings: {} },
  };
}

/** `bad-habits-backup-YYYY-MM-DD.json`, on the phone's local calendar. */
export function backupFileName(date: Date): string {
  return `bad-habits-backup-${todayISO(date)}.json`;
}

/**
 * Reads and fully validates a backup; nothing it accepts can fail a replace on its shape. The volume
 * budget guards against crafted files, so it is skipped (`checkVolume: false`) for the phone's own data.
 */
export function parseBackup(
  text: string,
  today: ISODate = todayISO(new Date()),
  { checkVolume = true }: { checkVolume?: boolean } = {},
): ParseResult {
  if (utf8Length(text) > MAX_BACKUP_BYTES) return { ok: false, reason: 'tooLarge' };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (!isObject(raw) || raw.app !== 'bad-habits' || !isInt(raw.format)) {
    return { ok: false, reason: 'invalid' };
  }
  if (raw.format > BACKUP_FORMAT) return { ok: false, reason: 'newer' };
  if (
    !isTimestamp(raw.exportedAt) ||
    raw.exportedAt.length > TEXT_MAX.stamp ||
    !isBackupData(raw.data, today, checkVolume)
  ) {
    return { ok: false, reason: 'invalid' };
  }
  const file: BackupFile = {
    app: 'bad-habits',
    format: raw.format,
    exportedAt: raw.exportedAt,
    data: {
      ...raw.data,
      habits: raw.data.habits.map((h) => ({ ...h, unitOne: h.unitOne ?? null })),
      decisions: raw.data.decisions.map((d) => ({ ...d, payload: cleanPayload(d.payload) })),
    },
  };
  return {
    ok: true,
    file,
    summary: {
      habits: file.data.habits.length,
      entries: file.data.logs.length,
      exportedAt: file.exportedAt,
    },
  };
}

/** A decision payload rebuilt from the two keys the app writes; anything else in it is dropped. */
function cleanPayload(payload: Decision['payload']): Decision['payload'] {
  if (payload === null) return null;
  const { newFinalGoal, newFinalTotal } = payload;
  return {
    ...(newFinalGoal === undefined ? {} : { newFinalGoal }),
    ...(newFinalTotal === undefined ? {} : { newFinalTotal }),
  };
}

/** UTF-8 byte length without allocating an encoded copy (a lone surrogate counts as 3 bytes). */
function utf8Length(text: string): number {
  // UTF-8 never uses fewer bytes than UTF-16 code units, so a long string is too large outright.
  if (text.length > MAX_BACKUP_BYTES) return text.length;
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff && isLowSurrogate(text.charCodeAt(i + 1))) {
      bytes += 4;
      i++;
    } else bytes += 3;
  }
  return bytes;
}

const isLowSurrogate = (code: number): boolean => code >= 0xdc00 && code <= 0xdfff;

type Obj = Record<string, unknown>;
type Check = (v: unknown) => boolean;

const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isBool: Check = (v) => typeof v === 'boolean';
/** Every number the app stores is an integer (minutes, counts, cents, percents). */
const isInt = (v: unknown): v is number => Number.isInteger(v);
const nullable =
  (check: Check): Check =>
  (v) =>
    v === null || check(v);
const optional =
  (check: Check): Check =>
  (v) =>
    v === undefined || check(v);
const oneOf =
  (...values: readonly unknown[]): Check =>
  (v) =>
    values.includes(v);

/** A real calendar date written as `YYYY-MM-DD`; the engine's date math relies on it. */
const isISODate: Check = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};
const isTime: Check = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isTimestamp = (v: unknown): v is string =>
  typeof v === 'string' && !Number.isNaN(Date.parse(v));
const intIn =
  (min: number, max: number): Check =>
  (v) =>
    isInt(v) && v >= min && v <= max;

const shape =
  (fields: Record<string, Check>): Check =>
  (v) =>
    isObject(v) && Object.entries(fields).every(([key, check]) => check(v[key]));

/** Dates before this, or more than `FUTURE_DAYS` after the import day, are not the app's. */
export const MIN_DATE = '2000-01-01';
export const FUTURE_DAYS = 366;
/** Generous on purpose (the form allows 40 and 20): the point is to refuse megabyte strings. */
export const TEXT_MAX = { name: 200, unit: 100, long: 20_000, icon: 64, stamp: 64 } as const;
/** Ids the app makes are UUIDs or `mock-…`; this also stops path-like ids. */
export const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

const isId: Check = (v) => typeof v === 'string' && ID_PATTERN.test(v);
const text =
  (max: number): Check =>
  (v) =>
    typeof v === 'string' && v.length <= max;

/** A real date from `MIN_DATE` to `latest` (`FUTURE_DAYS` after the import day, computed once). */
const dateUpTo =
  (latest: ISODate): Check =>
  (v) =>
    isISODate(v) && (v as string) >= MIN_DATE && (v as string) <= latest;

const isHabit = (latest: ISODate): Check =>
  shape({
    id: isId,
    name: text(TEXT_MAX.name),
    icon: text(TEXT_MAX.icon),
    unit: nullable(text(TEXT_MAX.unit)),
    // Left out by backups made before the singular existed.
    unitOne: optional(nullable(text(TEXT_MAX.unit))),
    kind: oneOf('build_up', 'cut_down', 'fixed'),
    measure: oneOf('check', 'count', 'minutes', 'money'),
    period: oneOf('day', 'week', 'month'),
    weekStart: oneOf(0, 1, 2, 3, 4, 5, 6),
    why: nullable(text(TEXT_MAX.long)),
    identity: nullable(text(TEXT_MAX.long)),
    createdOn: dateUpTo(latest),
    status: oneOf('active', 'completed', 'archived'),
    sortOrder: isInt,
  });

const isRevision = (latest: ISODate): Check =>
  shape({
    id: isId,
    habitId: isId,
    effectiveFrom: dateUpTo(latest),
    finalGoal: nullable(isInt),
    startPercent: nullable(isInt),
    startTarget: nullable(isInt),
    baseline: nullable(isInt),
    limit: nullable(isInt),
    target: nullable(isInt),
    finalTotal: nullable(isInt),
    endless: isBool,
  });

const isReminderShape = shape({
  habitId: isId,
  enabled: isBool,
  time: text(16),
  daysMask: intIn(0, 0b1111111),
  whenWhere: nullable(text(TEXT_MAX.long)),
});
/** A switched-off reminder may keep a half-typed time (the form allows it); one that is on can't. */
const isReminder: Check = (v) =>
  isReminderShape(v) && (!(v as Obj).enabled || isTime((v as Obj).time));

/** The value is checked against the habit's measure separately, in `isBackupData`. */
const isLog = (latest: ISODate): Check =>
  shape({ id: isId, habitId: isId, date: dateUpTo(latest), value: isInt, createdAt: text(64) });

const isDecision = (latest: ISODate): Check =>
  shape({
    id: isId,
    habitId: isId,
    type: oneOf('level_up_goal', 'keep_guarding', 'completed', 'archived', 'restored'),
    at: dateUpTo(latest),
    payload: nullable(shape({ newFinalGoal: optional(isInt), newFinalTotal: optional(isInt) })),
    seq: isInt,
  });

/**
 * What the app itself can write into a revision, by the habit's kind, measure and period (the form
 * and the store's level-up). A yes/no ("check") habit follows the fixed rule too: older versions let
 * it carry a target and a total. Its goal cap is the count one (the check measure has a cap of 1).
 */
function isRevisionFor(habit: Obj, revision: Obj): boolean {
  const measure = habit.measure as Measure;
  const max = maxGoalValue(measure === 'check' ? 'count' : measure, habit.period as Period);
  const goal = intIn(1, max);
  if (habit.kind === 'build_up') {
    const { finalGoal, startPercent, startTarget } = revision;
    // startTarget is the level reached before a level up or an edit; an edit can lower the final
    // goal under it, so it only has to fit any goal of the measure (the month is the widest).
    const startMax = maxGoalValue(measure, 'month');
    return (
      goal(finalGoal) &&
      (startPercent === null || intIn(START_PERCENT_MIN, START_PERCENT_MAX)(startPercent)) &&
      (startTarget === null || intIn(1, startMax)(startTarget))
    );
  }
  if (habit.kind === 'cut_down') {
    const { baseline, limit } = revision;
    return goal(baseline) && intIn(0, max)(limit) && (baseline as number) > (limit as number);
  }
  const { target, finalTotal } = revision;
  return (
    goal(target) &&
    (finalTotal === null || (goal(finalTotal) && (finalTotal as number) >= (target as number)))
  );
}

/** A level-up payload follows the same caps as the goal it sets. */
function isPayloadFor(habit: Obj, payload: unknown): boolean {
  if (payload === null || habit.measure === 'check') return true;
  const goal = intIn(1, maxGoalValue(habit.measure as Measure, habit.period as Period));
  const { newFinalGoal, newFinalTotal } = payload as Obj;
  return (
    (newFinalGoal === undefined || goal(newFinalGoal)) &&
    (newFinalTotal === undefined || goal(newFinalTotal))
  );
}

/** The values the store reads back, checked as strictly as Settings could have written them. */
const SETTING_CHECKS: Record<keyof AppSettings, Check> = {
  currency: oneOf(
    ...Object.keys({ EUR: true, USD: true, GBP: true, BRL: true } satisfies Record<
      AppSettings['currency'],
      true
    >),
  ),
  // Settings offers Monday or Sunday only.
  weekStart: oneOf(0, 1),
  theme: oneOf(
    ...Object.keys({ system: true, light: true, dark: true } satisfies Record<
      AppSettings['theme'],
      true
    >),
  ),
  eveningCheck: shape({ enabled: isBool, time: isTime }),
};

const isAck = shape({ levelUpsSeen: intIn(0, Number.MAX_SAFE_INTEGER), finishSeen: isBool });

/** Checks the included settings; other keys are ignored here and never written by a replace. */
function areSettingsValid(settings: Obj, habitIds: ReadonlySet<string>): boolean {
  return Object.entries(settings).every(([key, value]) => {
    if (!isIncludedSettingKey(key, habitIds)) return true;
    if (key.startsWith('ack.')) return isAck(value);
    return SETTING_CHECKS[key.slice('settings.'.length) as keyof AppSettings](value);
  });
}

const listOf = (v: unknown, check: Check): v is Obj[] => Array.isArray(v) && v.every(check);

const uniqueBy = (rows: Obj[], key: string): boolean =>
  new Set(rows.map((r) => r[key])).size === rows.length;

/** More habits than anyone keeps; a crafted file of thousands would freeze every launch. */
export const MAX_HABITS = 1000;
/** The most `evaluate()` work, in the unit of `evaluationWork`, a file may ask of every launch. */
export const MAX_EVALUATION_WORK = 24_000_000;

/**
 * Roughly what evaluate() costs for every habit on each launch: days since the habit began (to its
 * completion, where evaluate() stops) times a fixed per-day cost plus its revisions and decisions.
 * A heavy real user (50 habits, ten years, a few edits each) is under 9 million.
 */
function evaluationWork(habits: Obj[], revisions: Obj[], decisions: Obj[], today: ISODate): number {
  const extra = new Map<unknown, number>();
  const decisionsOf = new Map<unknown, Decision[]>();
  for (const row of [...revisions, ...decisions]) {
    extra.set(row.habitId, (extra.get(row.habitId) ?? 0) + 1);
  }
  for (const d of decisions) {
    const list = decisionsOf.get(d.habitId) ?? [];
    list.push(d as unknown as Decision);
    decisionsOf.set(d.habitId, list);
  }
  let work = 0;
  for (const habit of habits) {
    // The engine's own rule, ignoring `status`: it stops at a completion no later restore undid.
    const { completedOn } = statusWindows(decisionsOf.get(habit.id) ?? []);
    const end = completedOn !== null && completedOn < today ? completedOn : today;
    const days = Math.max(0, diffDays(habit.createdOn as ISODate, end));
    work += days * (40 + (extra.get(habit.id) ?? 0));
  }
  return work;
}

function isBackupData(v: unknown, today: ISODate, checkVolume: boolean): v is BackupData {
  const latest = addDays(today, FUTURE_DAYS);
  if (!isObject(v) || !isObject(v.settings)) return false;
  const { habits, revisions, reminders, logs, decisions } = v;
  if (
    !listOf(habits, isHabit(latest)) ||
    !listOf(revisions, isRevision(latest)) ||
    !listOf(reminders, isReminder) ||
    !listOf(logs, isLog(latest)) ||
    !listOf(decisions, isDecision(latest))
  ) {
    return false;
  }
  // Duplicate keys would fail the replace on a primary key; catch them before anything changes.
  if (
    !uniqueBy(habits, 'id') ||
    !uniqueBy(revisions, 'id') ||
    !uniqueBy(reminders, 'habitId') ||
    !uniqueBy(logs, 'id') ||
    !uniqueBy(decisions, 'id')
  ) {
    return false;
  }
  const habitIds = new Set(habits.map((h) => h.id as string));
  if (
    ![revisions, reminders, logs, decisions].every((rows) =>
      rows.every((row) => habitIds.has(row.habitId as string)),
    )
  ) {
    return false;
  }
  // evaluate() needs at least one revision per habit.
  const withRevisions = new Set(revisions.map((r) => r.habitId));
  if (!habits.every((h) => withRevisions.has(h.id))) return false;
  if (
    checkVolume &&
    (habits.length > MAX_HABITS ||
      evaluationWork(habits, revisions, decisions, today) > MAX_EVALUATION_WORK)
  ) {
    return false;
  }
  // Goals the engine can't climb (or that no form could save) are refused per habit kind.
  const habitById = new Map(habits.map((h) => [h.id as string, h]));
  if (
    !revisions.every((r) => isRevisionFor(habitById.get(r.habitId as string) as Obj, r)) ||
    !decisions.every((d) => isPayloadFor(habitById.get(d.habitId as string) as Obj, d.payload))
  ) {
    return false;
  }
  // The same caps the store enforces when a log is entered.
  const measures = new Map(habits.map((h) => [h.id, h.measure as Measure]));
  const logsInRange = logs.every((log) => {
    const max = MAX_LOG_VALUE[measures.get(log.habitId) as Measure];
    return intIn(1, max)(log.value);
  });
  return logsInRange && areSettingsValid(v.settings, habitIds);
}
