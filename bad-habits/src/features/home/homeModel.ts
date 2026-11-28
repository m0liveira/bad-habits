import type { TFunction } from 'i18next';
import type { HabitState } from '@/domain/engine';
import type { Habit, Period, Revision } from '@/domain/types';
import { formatAmount, formatISODate } from '@/lib/format';
import type { AppSettings } from '@/state/store';

type Currency = AppSettings['currency'];

export interface CardModel {
  id: string;
  title: string;
  icon: string;
  /** A check mark only for Yes/No habits; "+" for every other measure. */
  glyph: 'check' | 'plus';
  done: boolean;
  /** Done this period; used for sorting and fading. Cut-down habits are never met. */
  met: boolean;
  bar: { value: number; max: number; pace?: number; tone: 'onPace' | 'behind' | 'over' };
  /** Under the bar, left: "10 / 6 min", "2 / 4 max drinks", "Completed". */
  progressText: string;
  /** Under the bar, right: what is left in the period ("8 left today", "done this week"). */
  leftText: string;
  /** Under the name: the live final-goal percentage, or the streak for endless habits. */
  goalText: string;
  a11yLogLabel: string;
  finishBanner: boolean;
}

export type QuickLogPlan = { kind: 'log'; value: number } | { kind: 'amount' } | { kind: 'none' };

/** What the quick-log button does: mark done, log one, or ask for an amount. */
type LogAction = 'done' | 'one' | 'amount';

function logActionFor(h: Habit): LogAction {
  // Minutes and money always ask for an amount: a session can be longer than the target.
  if (h.measure === 'money' || h.measure === 'minutes') return 'amount';
  if (h.measure === 'check' && h.period === 'day') return 'done';
  return 'one';
}

/**
 * True when the current period's total already meets its target, also on a warm-up or restore
 * day (cut-down habits are never "done").
 */
export function isDone(s: HabitState): boolean {
  return s.kind !== 'cut_down' && s.current !== null && s.current.total >= s.current.target;
}

/** What pressing the quick-log button does right now. */
export function quickLogPlan(h: Habit, s: HabitState): QuickLogPlan {
  const action = logActionFor(h);
  if (action === 'amount') return { kind: 'amount' };
  if (action === 'one') return { kind: 'log', value: 1 };
  if (isDone(s)) return { kind: 'none' };
  return { kind: 'log', value: 1 };
}

const STREAK_KEYS = {
  day: 'detail.streakDay',
  week: 'detail.streakWeek',
  month: 'detail.streakMonth',
} as const;

/** Streak length in the habit's own unit: "4 days", "1 week". */
export function streakLength(period: Period, count: number, t: TFunction): string {
  return t(STREAK_KEYS[period], { count });
}

const percentOf = (part: number, whole: number): number =>
  whole > 0 ? Math.min(100, Math.max(0, Math.round((part / whole) * 100))) : 100;

/** "10 / 6 min", "€40 / €100", "12 / 20 reps", "2 / 4 max drinks", "20 / max 30 min". */
function progressText(h: Habit, s: HabitState, t: TFunction, c: Currency): string {
  const cur = s.current;
  if (!cur) return '';
  if (s.measure === 'check') return t(isDone(s) ? 'home.checkDone' : 'home.checkOpen');
  const cut = s.kind === 'cut_down';
  if (s.measure === 'minutes') {
    // The unit appears once, after the target.
    const key = cut ? 'home.progressMaxMinutes' : 'home.progressPair';
    return t(key, { total: cur.total, target: formatAmount(cur.target, 'minutes', c) });
  }
  const values = {
    total: formatAmount(cur.total, s.measure, c),
    target: formatAmount(cur.target, s.measure, c),
  };
  if (s.measure === 'count' && h.unit) {
    return t(cut ? 'home.progressMaxUnit' : 'home.progressPairUnit', { ...values, unit: h.unit });
  }
  return t(cut ? 'home.progressMax' : 'home.progressPair', values);
}

const DONE_KEYS = { day: 'home.doneDay', week: 'home.doneWeek', month: 'home.doneMonth' } as const;
const LEFT_KEYS = { day: 'home.leftDay', week: 'home.moreWeek', month: 'home.moreMonth' } as const;
// Cut-down room never says "more": it would read as a nudge to drink or scroll more.
const ROOM_KEYS = { day: 'home.leftDay', week: 'home.leftWeek', month: 'home.leftMonth' } as const;

/** "done today", "4 min left today", "€60 more this week", "1 over". Counts show the number only. */
function leftText(s: HabitState, t: TFunction, c: Currency): string {
  const cur = s.current;
  if (!cur) return '';
  if (s.measure === 'check' && s.period === 'day') return '';
  const fmt = (n: number) => formatAmount(n, s.measure, c);
  if (s.kind === 'cut_down') {
    const room = cur.target - cur.total;
    return room >= 0
      ? t(ROOM_KEYS[s.period], { value: fmt(room) })
      : t('home.over', { value: fmt(-room) });
  }
  if (isDone(s)) return t(DONE_KEYS[s.period]);
  return t(LEFT_KEYS[s.period], { value: fmt(cur.target - cur.total) });
}

const PER_KEYS = { week: 'home.unitWeek', month: 'home.unitMonth' } as const;
const CARD_STREAK_KEYS = {
  day: 'home.streakDays',
  week: 'home.streakWeeks',
  month: 'home.streakMonths',
} as const;

/** "33% of 30 min", "33% of 3 / wk", "20% toward 0", "32% of €2,000", "streak 6 days". */
function goalText(s: HabitState, revision: Revision, t: TFunction, c: Currency): string {
  const fmt = (n: number) => formatAmount(n, s.measure, c);
  const final = s.ladder[s.ladder.length - 1];
  if (s.kind === 'cut_down') {
    const baseline = revision.baseline ?? s.ladder[0];
    const limit = revision.limit ?? final;
    // A degenerate journey (baseline at the limit) has nowhere left to go: 100%.
    const percent = percentOf(baseline - s.currentTarget, baseline - limit);
    return t('home.cutPercent', { percent, limit: fmt(limit) });
  }
  if (s.kind === 'fixed') {
    if (s.finalTotal === null) {
      // The card abbreviates ("2 wk"); Detail's streak row spells it out.
      const value = t(CARD_STREAK_KEYS[s.period], { count: s.streak.current });
      return t('home.streakText', { value });
    }
    const percent = percentOf(s.cumulativeTotal, s.finalTotal);
    return t('home.goalPercent', { percent, goal: fmt(s.finalTotal) });
  }
  const goal = revision.finalGoal ?? final;
  const percent = percentOf(s.current?.total ?? 0, goal);
  if (s.period === 'day') return t('home.goalPercent', { percent, goal: fmt(goal) });
  return t('home.goalPercentPer', { percent, goal: fmt(goal), unit: t(PER_KEYS[s.period]) });
}

function a11yLabel(h: Habit, s: HabitState, action: LogAction, t: TFunction, c: Currency): string {
  const when = { day: 'home.whenDay', week: 'home.whenWeek', month: 'home.whenMonth' } as const;
  const keys = { done: 'home.logDone', one: 'home.logOne', amount: 'home.logAmount' } as const;
  const fmt = (n: number) => formatAmount(n, s.measure, c);
  return t(keys[action], {
    name: h.name,
    total: fmt(s.current?.total ?? 0),
    target: fmt(s.current?.target ?? s.currentTarget),
    when: t(when[s.period]),
  });
}

/** `revision` is the one in effect today: it carries the cut-down baseline and the final goal. */
export function toCardModel(
  h: Habit,
  s: HabitState,
  revision: Revision,
  t: TFunction,
  currency: Currency,
): CardModel {
  const cur = s.current;
  const paced = s.kind !== 'cut_down' && s.period !== 'day';
  let tone: CardModel['bar']['tone'] = 'onPace';
  if (s.kind === 'cut_down') {
    if (cur && cur.total > cur.target) tone = 'over';
  } else if (cur && !cur.onPace && !(s.period === 'day' && cur.result === 'in_progress')) {
    // A daily habit whose day is still in progress is not "behind" yet.
    tone = 'behind';
  }
  const done = isDone(s);
  return {
    id: h.id,
    title: h.name,
    icon: h.icon,
    glyph: h.measure === 'check' ? 'check' : 'plus',
    done,
    met: done,
    bar: {
      value: cur?.total ?? 0,
      max: cur?.target ?? s.currentTarget,
      ...(paced && cur ? { pace: cur.pace } : {}),
      tone,
    },
    progressText: progressText(h, s, t, currency),
    leftText: leftText(s, t, currency),
    goalText: goalText(s, revision, t, currency),
    a11yLogLabel: a11yLabel(h, s, logActionFor(h), t, currency),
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
      ? formatISODate(end, { weekday: 'short' })
      : formatISODate(end, { month: 'short', day: 'numeric' });
  return t('home.ends', { when });
}
