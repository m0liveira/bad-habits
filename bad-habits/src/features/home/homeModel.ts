import type { TFunction } from 'i18next';
import type { HabitState } from '@/domain/engine';
import type { Habit, ISODate, Period } from '@/domain/types';
import { formatAmount } from '@/lib/format';
import type { AppSettings } from '@/state/store';

type Currency = AppSettings['currency'];

export interface CardModel {
  id: string;
  title: string;
  emoji: string;
  glyph: 'check' | 'plusOne' | 'plusAmount';
  done: boolean;
  bar: { value: number; max: number; pace?: number; tone: 'onPace' | 'behind' | 'over' };
  statusText: string;
  levelTag: string;
  a11yLogLabel: string;
  finishBanner: boolean;
}

export type QuickLogPlan = { kind: 'log'; value: number } | { kind: 'amount' } | { kind: 'none' };

/** Formats a calendar date in English, independent of the device timezone. */
export function formatISO(date: ISODate, options: Intl.DateTimeFormatOptions): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en', { ...options, timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

function glyphFor(h: Habit): CardModel['glyph'] {
  const daily = h.period === 'day';
  if (h.measure === 'money') return 'plusAmount';
  // A cut-down minutes log is an amount of the thing being cut, never a fixed "Done".
  if (h.measure === 'minutes') return daily && h.kind !== 'cut_down' ? 'check' : 'plusAmount';
  if (h.measure === 'check') return daily ? 'check' : 'plusOne';
  return 'plusOne';
}

/** True when the current period already meets its target (cut-down habits are never "done"). */
export function isDone(s: HabitState): boolean {
  return s.kind !== 'cut_down' && s.current?.result === 'good';
}

/** What pressing the quick-log button does right now. */
export function quickLogPlan(h: Habit, s: HabitState): QuickLogPlan {
  const glyph = glyphFor(h);
  if (glyph === 'plusAmount') return { kind: 'amount' };
  if (glyph === 'plusOne') return { kind: 'log', value: 1 };
  if (isDone(s)) return { kind: 'none' };
  return { kind: 'log', value: h.measure === 'minutes' ? s.currentTarget : 1 };
}

/** "6 / 6 min": the unit appears once for minutes, on both sides for money. */
function pair(total: number, target: number, s: HabitState, t: TFunction, c: Currency): string {
  const key = s.kind === 'cut_down' ? 'home.pairMax' : 'home.pair';
  const left = s.measure === 'minutes' ? String(total) : formatAmount(total, s.measure, c);
  return t(key, { total: left, target: formatAmount(target, s.measure, c) });
}

/** Pace rounded to whole units (whole currency units for money). */
function roundedPace(pace: number, s: HabitState): number {
  const unit = s.measure === 'money' ? 100 : 1;
  return Math.round(pace / unit) * unit;
}

function statusText(s: HabitState, t: TFunction, c: Currency): string {
  const cur = s.current;
  if (!cur) return '';
  const base = pair(cur.total, cur.target, s, t, c);
  const fmt = (n: number) => formatAmount(n, s.measure, c);
  if (s.kind === 'cut_down') {
    const room = cur.target - cur.total;
    const tail =
      room >= 0 ? t('home.left', { value: fmt(room) }) : t('home.over', { value: fmt(-room) });
    return `${base} · ${tail}`;
  }
  if (s.period === 'day') return base;
  return `${base} · ${t('home.onPace', { value: fmt(roundedPace(cur.pace, s)) })}`;
}

function levelTag(s: HabitState, t: TFunction, c: Currency): string {
  const fmt = (n: number) => formatAmount(n, s.measure, c);
  const final = s.ladder[s.ladder.length - 1];
  if (s.kind === 'cut_down') {
    return t('home.levelCut', { from: fmt(s.currentTarget), to: fmt(final) });
  }
  if (s.kind === 'fixed') {
    return s.finalTotal === null
      ? t('home.levelStreak', { count: s.streak.current })
      : t('home.levelTotal', { total: fmt(s.cumulativeTotal), goal: fmt(s.finalTotal) });
  }
  if (s.measure === 'count' || s.measure === 'check') {
    const unit = { day: 'home.unitDay', week: 'home.unitWeek', month: 'home.unitMonth' } as const;
    return t('home.levelCount', { current: s.currentTarget, final, unit: t(unit[s.period]) });
  }
  return t('home.levelPercent', {
    percent: Math.round((s.currentTarget / final) * 100),
    goal: fmt(final),
  });
}

function a11yLabel(
  h: Habit,
  s: HabitState,
  glyph: CardModel['glyph'],
  t: TFunction,
  c: Currency,
): string {
  const when = { day: 'home.whenDay', week: 'home.whenWeek', month: 'home.whenMonth' } as const;
  const keys = {
    check: 'home.logDone',
    plusOne: 'home.logOne',
    plusAmount: 'home.logAmount',
  } as const;
  const fmt = (n: number) => formatAmount(n, s.measure, c);
  return t(keys[glyph], {
    name: h.name,
    total: fmt(s.current?.total ?? 0),
    target: fmt(s.current?.target ?? s.currentTarget),
    when: t(when[s.period]),
  });
}

export function toCardModel(h: Habit, s: HabitState, t: TFunction, currency: Currency): CardModel {
  const cur = s.current;
  const paced = s.kind !== 'cut_down' && s.period !== 'day';
  const glyph = glyphFor(h);
  let tone: CardModel['bar']['tone'] = 'onPace';
  if (s.kind === 'cut_down') {
    if (cur && cur.total > cur.target) tone = 'over';
  } else if (cur && !cur.onPace && !(s.period === 'day' && cur.result === 'in_progress')) {
    // A daily habit whose day is still in progress is not "behind" yet.
    tone = 'behind';
  }
  return {
    id: h.id,
    title: h.name,
    emoji: h.emoji,
    glyph,
    done: isDone(s),
    bar: {
      value: cur?.total ?? 0,
      max: cur?.target ?? s.currentTarget,
      ...(paced && cur ? { pace: cur.pace } : {}),
      tone,
    },
    statusText: statusText(s, t, currency),
    levelTag: levelTag(s, t, currency),
    a11yLogLabel: a11yLabel(h, s, glyph, t, currency),
    finishBanner: s.awaitingFinishChoice,
  };
}

/** The trailing text of a section header: "1/1 done", "ends Sun", "ends Nov 30". */
export function sectionTrailing(
  period: Period,
  states: HabitState[],
  t: TFunction,
): string | undefined {
  if (period === 'day') {
    // Cut-down habits have no "done", so they stay out of the count.
    const counted = states.filter((s) => s.kind !== 'cut_down');
    if (counted.length === 0) return undefined;
    return t('home.doneCount', { done: counted.filter(isDone).length, total: counted.length });
  }
  const end = states.find((s) => s.current)?.current?.range.end;
  if (!end) return undefined;
  const when =
    period === 'week'
      ? formatISO(end, { weekday: 'short' })
      : formatISO(end, { month: 'short', day: 'numeric' });
  return t('home.ends', { when });
}
