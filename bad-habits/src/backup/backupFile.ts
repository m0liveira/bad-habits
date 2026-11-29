import type { Repository } from '@/data/repository';
import type { Decision, Habit, LogEntry, Reminder, Revision } from '@/domain/types';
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
];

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

/** `bad-habits-backup-YYYY-MM-DD.json`, on the phone's local calendar. */
export function backupFileName(date: Date): string {
  return `bad-habits-backup-${todayISO(date)}.json`;
}

/** Reads and fully validates a backup; nothing it accepts can fail a replace on its shape. */
export function parseBackup(text: string): ParseResult {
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
  if (typeof raw.exportedAt !== 'string' || !isBackupData(raw.data)) {
    return { ok: false, reason: 'invalid' };
  }
  const file: BackupFile = {
    app: 'bad-habits',
    format: raw.format,
    exportedAt: raw.exportedAt,
    data: raw.data,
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
const isStr: Check = (v) => typeof v === 'string';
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

const shape =
  (fields: Record<string, Check>): Check =>
  (v) =>
    isObject(v) && Object.entries(fields).every(([key, check]) => check(v[key]));

const isHabit = shape({
  id: isStr,
  name: isStr,
  icon: isStr,
  unit: nullable(isStr),
  kind: oneOf('build_up', 'cut_down', 'fixed'),
  measure: oneOf('check', 'count', 'minutes', 'money'),
  period: oneOf('day', 'week', 'month'),
  weekStart: oneOf(0, 1, 2, 3, 4, 5, 6),
  why: nullable(isStr),
  identity: nullable(isStr),
  createdOn: isStr,
  status: oneOf('active', 'completed', 'archived'),
  sortOrder: isInt,
});

const isRevision = shape({
  id: isStr,
  habitId: isStr,
  effectiveFrom: isStr,
  finalGoal: nullable(isInt),
  startPercent: nullable(isInt),
  startTarget: nullable(isInt),
  baseline: nullable(isInt),
  limit: nullable(isInt),
  target: nullable(isInt),
  finalTotal: nullable(isInt),
  endless: isBool,
});

const isReminder = shape({
  habitId: isStr,
  enabled: isBool,
  time: isStr,
  daysMask: isInt,
  whenWhere: nullable(isStr),
});

const isLog = shape({ id: isStr, habitId: isStr, date: isStr, value: isInt, createdAt: isStr });

const isDecision = shape({
  id: isStr,
  habitId: isStr,
  type: oneOf('level_up_goal', 'keep_guarding', 'completed', 'archived', 'restored'),
  at: isStr,
  payload: nullable(shape({ newFinalGoal: optional(isInt), newFinalTotal: optional(isInt) })),
  seq: isInt,
});

const listOf = (v: unknown, check: Check): v is Obj[] => Array.isArray(v) && v.every(check);

const uniqueBy = (rows: Obj[], key: string): boolean =>
  new Set(rows.map((r) => r[key])).size === rows.length;

function isBackupData(v: unknown): v is BackupData {
  if (!isObject(v) || !isObject(v.settings)) return false;
  const { habits, revisions, reminders, logs, decisions } = v;
  if (
    !listOf(habits, isHabit) ||
    !listOf(revisions, isRevision) ||
    !listOf(reminders, isReminder) ||
    !listOf(logs, isLog) ||
    !listOf(decisions, isDecision)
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
  const habitIds = new Set(habits.map((h) => h.id));
  return [revisions, reminders, logs, decisions].every((rows) =>
    rows.every((row) => habitIds.has(row.habitId)),
  );
}
