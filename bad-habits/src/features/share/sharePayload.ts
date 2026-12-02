import { TEXT_MAX } from '@/backup/backupFile';
import { periodRangeFor, revisionInEffect, statusWindows } from '@/domain/engine';
import { DEFAULT_START_PERCENT } from '@/domain/constants';
import { emptyDraft, type HabitDraft } from '@/domain/habitForm';
import { isHabitIcon } from '@/domain/icons';
import type { ISODate, Kind, Measure, Period, Revision } from '@/domain/types';
import { draftUnitOne } from '@/domain/units';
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
 * The revision the current journey began with: the one in effect when the latest restart's
 * period started (where the engine starts it too), else the habit's first.
 */
function journeyStart({ habit, revisions, decisions }: HabitBundle): Revision {
  const restartedOn = statusWindows(decisions).restartedOn.at(-1);
  if (restartedOn === undefined) return revisions[0];
  const { start } = periodRangeFor(restartedOn, habit.period, habit.weekStart);
  return revisionInEffect(revisions, start);
}

/**
 * The fresh-start setup of a habit: who it is and what it asks today, from the
 * current journey's start. A level-up carry-over (`startTarget`) is never shared.
 */
export function shareDraft(bundle: HabitBundle, today: ISODate): HabitDraft {
  const { habit, revisions, reminder } = bundle;
  const first = journeyStart(bundle);
  const current = revisionInEffect(revisions, today);
  return {
    name: habit.name,
    icon: habit.icon,
    unit: habit.unit ?? '',
    unitOne: draftUnitOne(habit),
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

/**
 * Text as a string of UTF-8 bytes (one char per byte), for `btoa`. Written out by hand because the
 * app runtime has no TextEncoder to rely on. A lone surrogate becomes U+FFFD, as TextEncoder does.
 */
function utf8Bytes(text: string): string {
  let bytes = '';
  for (const char of text) {
    let code = char.codePointAt(0) as number;
    if (code >= 0xd800 && code <= 0xdfff) code = 0xfffd;
    if (code < 0x80) bytes += String.fromCharCode(code);
    else if (code < 0x800) bytes += String.fromCharCode(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code < 0x10000) {
      bytes += String.fromCharCode(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    } else {
      bytes += String.fromCharCode(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return bytes;
}

/**
 * For a lead byte that starts a 2–4 byte sequence: its length and the allowed range of the second
 * byte, which shuts out overlong forms, surrogates and code points past U+10FFFF.
 */
function sequenceOf(lead: number): [length: number, lo: number, hi: number] | null {
  if (lead >= 0xc2 && lead <= 0xdf) return [2, 0x80, 0xbf];
  if (lead === 0xe0) return [3, 0xa0, 0xbf];
  if (lead === 0xed) return [3, 0x80, 0x9f];
  if (lead >= 0xe1 && lead <= 0xef) return [3, 0x80, 0xbf];
  if (lead === 0xf0) return [4, 0x90, 0xbf];
  if (lead >= 0xf1 && lead <= 0xf3) return [4, 0x80, 0xbf];
  if (lead === 0xf4) return [4, 0x80, 0x8f];
  return null;
}

/** Decodes a string of UTF-8 bytes (from `atob`); null when the bytes aren't valid UTF-8. */
function fromUtf8Bytes(bytes: string): string | null {
  let text = '';
  for (let i = 0; i < bytes.length;) {
    const lead = bytes.charCodeAt(i);
    if (lead < 0x80) {
      text += bytes[i];
      i += 1;
      continue;
    }
    const sequence = sequenceOf(lead);
    if (!sequence) return null;
    const [length, lo, hi] = sequence;
    if (i + length > bytes.length) return null;
    let code = lead & (0xff >> (length + 1));
    for (let k = 1; k < length; k++) {
      const next = bytes.charCodeAt(i + k);
      const [min, max] = k === 1 ? [lo, hi] : [0x80, 0xbf];
      if (next < min || next > max) return null;
      code = (code << 6) | (next & 0x3f);
    }
    text += String.fromCodePoint(code);
    i += length;
  }
  return text;
}

function toBase64Url(text: string): string {
  return btoa(utf8Bytes(text)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Null when the text isn't base64url of valid UTF-8; `atob` throws on bad base64. */
function fromBase64Url(param: string): string | null {
  const base64 = param.replace(/-/g, '+').replace(/_/g, '/');
  return fromUtf8Bytes(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
}

export function shareLink(draft: HabitDraft): string {
  return `${LINK_PREFIX}${toBase64Url(JSON.stringify({ v: SHARE_VERSION, ...draft }))}`;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Every amount the app stores is a whole number of minutes, counts, cents or percent. */
function isAmountOrAbsent(value: unknown): boolean {
  return value === undefined || (Number.isInteger(value) && (value as number) >= 0);
}

const isDaysMask = (value: unknown): boolean =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 0b1111111;

const isTextUpTo = (value: unknown, max: number): boolean =>
  typeof value === 'string' && value.length <= max;

/** The same text caps the backup import holds, so a shared habit can always be exported. */
function isDraft(value: Record<string, unknown>): boolean {
  const r = value.reminder;
  return (
    isTextUpTo(value.name, TEXT_MAX.name) &&
    typeof value.icon === 'string' &&
    isHabitIcon(value.icon) &&
    isTextUpTo(value.unit, TEXT_MAX.unit) &&
    (value.unitOne === undefined || isTextUpTo(value.unitOne, TEXT_MAX.unit)) &&
    isTextUpTo(value.why, TEXT_MAX.long) &&
    isTextUpTo(value.identity, TEXT_MAX.long) &&
    KINDS.includes(value.kind as Kind) &&
    MEASURES.includes(value.measure as Measure) &&
    PERIODS.includes(value.period as Period) &&
    OPTIONAL_NUMBERS.every((key) => isAmountOrAbsent(value[key])) &&
    (value.endless === undefined || typeof value.endless === 'boolean') &&
    isRecord(r) &&
    typeof r.enabled === 'boolean' &&
    typeof r.time === 'string' &&
    isDaysMask(r.daysMask) &&
    isTextUpTo(r.whenWhere, TEXT_MAX.long)
  );
}

/** Reads the `h` parameter of a share link; null when it is damaged or not understood. */
export function readShareParam(h: string): HabitDraft | null {
  try {
    const json = fromBase64Url(h);
    if (json === null) return null;
    const parsed: unknown = JSON.parse(json);
    if (!isRecord(parsed) || parsed.v !== SHARE_VERSION || !isDraft(parsed)) return null;
    // A shared start is always a fresh one, so a carried-over level never comes in.
    const { v: _version, startTarget: _carried, ...draft } = parsed;
    // Links made before the singular existed, or with it blank, leave it to the rule.
    return {
      ...draft,
      unitOne: draftUnitOne(draft as { unit: string; unitOne?: string }),
    } as unknown as HabitDraft;
  } catch {
    return null;
  }
}

export function fitsQr(link: string): boolean {
  return utf8Bytes(link).length <= QR_MAX_LINK_BYTES;
}
