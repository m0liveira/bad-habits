import { revisionInEffect } from '@/domain/engine';
import { DEFAULT_START_PERCENT } from '@/domain/constants';
import { emptyDraft, type HabitDraft } from '@/domain/habitForm';
import { isHabitIcon } from '@/domain/icons';
import type { ISODate, Kind, Measure, Period } from '@/domain/types';
import type { HabitBundle } from '@/data/repository';

export const SHARE_VERSION = 1;
/** Longest link that still makes a scannable QR code. */
export const QR_MAX_LINK_BYTES = 1800;

const LINK_PREFIX = 'badhabits://share?h=';
const KINDS: readonly Kind[] = ['build_up', 'cut_down', 'fixed'];
const MEASURES: readonly Measure[] = ['check', 'count', 'minutes', 'money'];
const PERIODS: readonly Period[] = ['day', 'week', 'month'];
const OPTIONAL_NUMBERS = [
  'finalGoal',
  'startPercent',
  'baseline',
  'limit',
  'target',
  'finalTotal',
] as const;

/**
 * The fresh-start setup of a habit: who it is and what it asks today, from the
 * habit's original start. A level-up carry-over (`startTarget`) is never shared.
 */
export function shareDraft(bundle: HabitBundle, today: ISODate): HabitDraft {
  const { habit, revisions, reminder } = bundle;
  const first = revisions[0];
  const current = revisionInEffect(revisions, today);
  return {
    name: habit.name,
    icon: habit.icon,
    unit: habit.unit ?? '',
    why: habit.why ?? '',
    identity: habit.identity ?? '',
    kind: habit.kind,
    measure: habit.measure,
    period: habit.period,
    finalGoal: current.finalGoal ?? undefined,
    startPercent: first.startPercent ?? DEFAULT_START_PERCENT,
    baseline: first.baseline ?? undefined,
    limit: current.limit ?? undefined,
    target: current.target ?? undefined,
    endless: current.endless,
    finalTotal: current.finalTotal ?? undefined,
    reminder: reminder
      ? {
          enabled: reminder.enabled,
          time: reminder.time,
          daysMask: reminder.daysMask,
          whenWhere: reminder.whenWhere ?? '',
        }
      : emptyDraft.reminder,
  };
}

function toBase64Url(text: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(param: string): string {
  const base64 = param.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function shareLink(draft: HabitDraft): string {
  return `${LINK_PREFIX}${toBase64Url(JSON.stringify({ v: SHARE_VERSION, ...draft }))}`;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function isNumberOrAbsent(value: unknown): boolean {
  return value === undefined || (typeof value === 'number' && Number.isFinite(value));
}

function isDraft(value: Record<string, unknown>): boolean {
  const r = value.reminder;
  return (
    typeof value.name === 'string' &&
    typeof value.icon === 'string' &&
    isHabitIcon(value.icon) &&
    typeof value.unit === 'string' &&
    typeof value.why === 'string' &&
    typeof value.identity === 'string' &&
    KINDS.includes(value.kind as Kind) &&
    MEASURES.includes(value.measure as Measure) &&
    PERIODS.includes(value.period as Period) &&
    OPTIONAL_NUMBERS.every((key) => isNumberOrAbsent(value[key])) &&
    (value.endless === undefined || typeof value.endless === 'boolean') &&
    isRecord(r) &&
    typeof r.enabled === 'boolean' &&
    typeof r.time === 'string' &&
    typeof r.daysMask === 'number' &&
    typeof r.whenWhere === 'string'
  );
}

/** Reads the `h` parameter of a share link; null when it is damaged or not understood. */
export function readShareParam(h: string): HabitDraft | null {
  try {
    const parsed: unknown = JSON.parse(fromBase64Url(h));
    if (!isRecord(parsed) || parsed.v !== SHARE_VERSION || !isDraft(parsed)) return null;
    // A shared start is always a fresh one, so a carried-over level never comes in.
    const { v: _version, startTarget: _carried, ...draft } = parsed;
    return draft as unknown as HabitDraft;
  } catch {
    return null;
  }
}

export function fitsQr(link: string): boolean {
  return new TextEncoder().encode(link).length <= QR_MAX_LINK_BYTES;
}
