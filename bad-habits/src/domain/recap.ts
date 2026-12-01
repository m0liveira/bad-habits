import {
  addDays,
  compareISO,
  holdsRestart,
  initialStreak,
  ladderFor,
  parseISO,
  revisionInEffect,
  statusWindows,
  stepStreak,
  type HabitState,
  type PeriodSummary,
  type StatusWindows,
} from './engine';
import type { Decision, Habit, ISODate, Kind, LogEntry, Measure, Period, Revision } from './types';

export interface RecapHabitInput {
  habit: Habit;
  revisions: Revision[];
  logs: LogEntry[];
  decisions: Decision[];
  state: HabitState;
}

export interface RecapTopHabit {
  habitId: string;
  name: string;
  icon: string;
  measure: Measure;
  unit: string | null;
  unitOne: string | null;
  daysShownUp: number;
  entries: number;
  total: number;
}

export interface Recap {
  year: number;
  /** Earliest habit `createdOn` when it falls in `year`, else null. */
  since: ISODate | null;
  /** min(Dec 31 of `year`, today). */
  through: ISODate;
  daysShownUp: number;
  entries: number;
  /** 0–3, best first. */
  top: RecapTopHabit[];
  bestStreak: { habitId: string; name: string; length: number; period: Period } | null;
  comebacks: number;
  /** Level-ups of all kinds. */
  levelUps: number;
  completed: number;
  /** Cut-down habits; null when none. */
  withinLimit: { days: number; names: string[] } | null;
  growth: {
    habitId: string;
    name: string;
    kind: Kind;
    measure: Measure;
    unit: string | null;
    unitOne: string | null;
    period: Period;
    levels: number;
    from: number;
    to: number;
  } | null;
  /** `month` is 1–12. */
  strongestMonth: { month: number; days: number } | null;
  previous: { daysShownUp: number; entries: number; levelUps: number } | null;
}

export const RECAP_MIN_DAYS = 14;
export const RECAP_OPENS = { month: 12, day: 26 };

type YearRecap = Omit<Recap, 'previous'>;

const pad = (n: number, width: number): string => String(n).padStart(width, '0');
const yearOf = (d: ISODate): number => parseISO(d).y;
const minISO = (a: ISODate, b: ISODate): ISODate => (compareISO(a, b) <= 0 ? a : b);
const maxISO = (a: ISODate, b: ISODate): ISODate => (compareISO(a, b) >= 0 ? a : b);
const bySortOrder = (a: RecapHabitInput, b: RecapHabitInput): number =>
  a.habit.sortOrder - b.habit.sortOrder;

/** Spec §5.2: only build-up and fixed habits count as showing up (and as entries). */
export function showsUp(kind: Kind): boolean {
  return kind !== 'cut_down';
}

/** Spec §5.1: the current year opens on Dec 26; future years never. */
function isAvailable(year: number, today: ISODate): boolean {
  const t = parseISO(today);
  if (year !== t.y) return year < t.y;
  return t.m > RECAP_OPENS.month || (t.m === RECAP_OPENS.month && t.d >= RECAP_OPENS.day);
}

interface YearWindow {
  year: number;
  start: ISODate;
  through: ISODate;
  today: ISODate;
}

function yearWindow(year: number, today: ISODate): YearWindow {
  return {
    year,
    start: `${pad(year, 4)}-01-01`,
    through: minISO(`${pad(year, 4)}-12-31`, today),
    today,
  };
}

const inWindow = (d: ISODate, w: YearWindow): boolean =>
  compareISO(d, w.start) >= 0 && compareISO(d, w.through) <= 0;

/** The habit's log entries dated Jan 1 – `through`. */
function logsInYear(h: RecapHabitInput, w: YearWindow): LogEntry[] {
  return h.logs.filter((l) => inWindow(l.date, w));
}

/**
 * Spec §5.2: a period belongs to the year its last day falls in. Only closed periods
 * count (ended before today and before completion), as in the engine's streak.
 */
function periodsInYear(h: RecapHabitInput, w: YearWindow): PeriodSummary[] {
  const { completedOn } = statusWindows(h.decisions);
  return h.state.periods.filter(
    (p) =>
      yearOf(p.range.end) === w.year &&
      p.result !== 'in_progress' &&
      compareISO(p.range.end, w.today) < 0 &&
      (completedOn === null || compareISO(p.range.end, completedOn) < 0),
  );
}

function bestStreakOf(periods: PeriodSummary[]): number {
  return periods.reduce((s, p) => stepStreak(s, p.result), initialStreak).best;
}

/** Spec §5.2: a miss followed by a good period, skipped and warmup periods ignored. */
function comebacksOf(periods: PeriodSummary[]): number {
  let afterMiss = false;
  let count = 0;
  for (const p of periods) {
    if (p.result === 'miss') afterMiss = true;
    else if (p.result === 'good') {
      if (afterMiss) count++;
      afterMiss = false;
    }
  }
  return count;
}

const levelUpsOf = (periods: PeriodSummary[]): number =>
  periods.filter((p) => p.event === 'level_up').length;

const completedIn = (h: RecapHabitInput, w: YearWindow): boolean =>
  h.decisions.some((d) => d.type === 'completed' && inWindow(d.at, w));

/** Days of `good` periods, clipped to Jan 1 – `through`. */
function goodDays(periods: PeriodSummary[], w: YearWindow): ISODate[] {
  const days: ISODate[] = [];
  for (const p of periods) {
    if (p.result !== 'good') continue;
    const end = minISO(p.range.end, w.through);
    for (let d = maxISO(p.range.start, w.start); compareISO(d, end) <= 0; d = addDays(d, 1)) {
      days.push(d);
    }
  }
  return days;
}

function topHabit(h: RecapHabitInput, logs: LogEntry[]): RecapTopHabit {
  const days = new Set(logs.map((l) => l.date)).size;
  const { habit } = h;
  return {
    habitId: habit.id,
    name: habit.name,
    icon: habit.icon,
    measure: habit.measure,
    unit: habit.unit,
    unitOne: habit.unitOne,
    daysShownUp: days,
    entries: logs.length,
    total: habit.measure === 'check' ? days : logs.reduce((sum, l) => sum + l.value, 0),
  };
}

function strongestMonthOf(days: Set<ISODate>): Recap['strongestMonth'] {
  const counts = new Array<number>(13).fill(0);
  for (const d of days) counts[parseISO(d).m]++;
  let best: Recap['strongestMonth'] = null;
  for (let month = 1; month <= 12; month++) {
    if (counts[month] > (best?.days ?? 0)) best = { month, days: counts[month] };
  }
  return best;
}

/** A habit's periods split by journey: a restart's period opens a new one. */
function journeysOf(periods: PeriodSummary[], windows: StatusWindows): PeriodSummary[][] {
  const journeys: PeriodSummary[][] = [];
  for (const p of periods) {
    if (journeys.length === 0 || holdsRestart(windows, p.range)) journeys.push([p]);
    else journeys[journeys.length - 1].push(p);
  }
  return journeys;
}

/** The level `p` moved to, on the ladder it was judged on. */
function levelReached(h: RecapHabitInput, p: PeriodSummary): number {
  const ladder = ladderFor(
    h.habit.kind,
    h.habit.measure,
    revisionInEffect(h.revisions, p.range.start),
  );
  if (p.event === 'level_up') return ladder[p.levelIndex + 1];
  if (p.event === 'level_down') return ladder[p.levelIndex - 1];
  return p.target;
}

/**
 * The target the habit stands at after `last`: a period's `target` is the level it was
 * judged on, before its own level change. The next period starts on the new level (on the
 * ladder then in effect); without one, the habit's final level. A restart's period already
 * stands on the next journey, so `last` then answers for itself.
 */
function targetAfter(h: RecapHabitInput, windows: StatusWindows, last: PeriodSummary): number {
  const next = h.state.periods[h.state.periods.indexOf(last) + 1];
  if (next === undefined) return h.state.currentTarget;
  return holdsRestart(windows, next.range) ? levelReached(h, last) : next.target;
}

/** The single journey, of any habit, that climbed the most levels in the year. */
function growthOf(
  sorted: RecapHabitInput[],
  periodsOf: Map<string, PeriodSummary[]>,
): Recap['growth'] {
  let best: { growth: NonNullable<Recap['growth']>; change: number } | null = null;
  for (const h of sorted) {
    const { habit } = h;
    if (habit.kind === 'fixed') continue;
    const windows = statusWindows(h.decisions);
    // A restart drops back to the first level, so growth never runs across one.
    for (const journey of journeysOf(periodsOf.get(habit.id) ?? [], windows)) {
      const levels = levelUpsOf(journey);
      if (levels === 0) continue;
      const from = journey[0].target;
      const to = targetAfter(h, windows, journey[journey.length - 1]);
      const change = from > 0 ? Math.abs(to - from) / from : 0;
      if (
        best &&
        (levels < best.growth.levels || (levels === best.growth.levels && change <= best.change))
      ) {
        continue;
      }
      best = {
        change,
        growth: {
          habitId: habit.id,
          name: habit.name,
          kind: habit.kind,
          measure: habit.measure,
          unit: habit.unit,
          unitOne: habit.unitOne,
          period: habit.period,
          levels,
          from,
          to,
        },
      };
    }
  }
  return best?.growth ?? null;
}

function yearRecap(
  habits: RecapHabitInput[],
  year: number,
  today: ISODate,
  preview = false,
): YearRecap | null {
  if (preview ? year > yearOf(today) : !isAvailable(year, today)) return null;
  const w = yearWindow(year, today);
  const sorted = habits
    .filter((h) => compareISO(h.habit.createdOn, w.through) <= 0)
    .sort(bySortOrder);

  const periodsOf = new Map(sorted.map((h) => [h.habit.id, periodsInYear(h, w)]));
  const showing = sorted.filter((h) => showsUp(h.habit.kind));
  const cutDown = sorted.filter((h) => h.habit.kind === 'cut_down');

  const shownDays = new Set<ISODate>();
  const tops: RecapTopHabit[] = [];
  let entries = 0;
  for (const h of showing) {
    const logs = logsInYear(h, w);
    for (const l of logs) shownDays.add(l.date);
    entries += logs.length;
    const top = topHabit(h, logs);
    if (top.daysShownUp > 0) tops.push(top);
  }
  if (shownDays.size < (preview ? 1 : RECAP_MIN_DAYS)) return null;

  // Stable sort: ties on days and entries keep sort order.
  const top = tops
    .sort((a, b) => b.daysShownUp - a.daysShownUp || b.entries - a.entries)
    .slice(0, 3);

  // Build-up and fixed only: a cut-down habit's run of within-limit days would read as the bad
  // habit being the achievement. The within-limit card celebrates that instead.
  let bestStreak: Recap['bestStreak'] = null;
  for (const h of showing) {
    const length = bestStreakOf(periodsOf.get(h.habit.id) ?? []);
    if (length > (bestStreak?.length ?? 0)) {
      bestStreak = { habitId: h.habit.id, name: h.habit.name, length, period: h.habit.period };
    }
  }

  const limitDays = new Set<ISODate>();
  const limitNames: string[] = [];
  for (const h of cutDown) {
    const days = goodDays(periodsOf.get(h.habit.id) ?? [], w);
    if (days.length === 0) continue;
    for (const d of days) limitDays.add(d);
    limitNames.push(h.habit.name);
  }

  const earliest = sorted.reduce<ISODate | null>(
    (min, h) => (min === null ? h.habit.createdOn : minISO(min, h.habit.createdOn)),
    null,
  );
  const sum = (list: RecapHabitInput[], f: (periods: PeriodSummary[]) => number): number =>
    list.reduce((total, h) => total + f(periodsOf.get(h.habit.id) ?? []), 0);

  return {
    year,
    since: earliest !== null && yearOf(earliest) === year ? earliest : null,
    through: w.through,
    daysShownUp: shownDays.size,
    entries,
    top,
    bestStreak,
    comebacks: sum(showing, comebacksOf),
    levelUps: sum(sorted, levelUpsOf),
    completed: sorted.filter((h) => completedIn(h, w)).length,
    withinLimit: limitNames.length > 0 ? { days: limitDays.size, names: limitNames } : null,
    growth: growthOf(sorted, periodsOf),
    strongestMonth: strongestMonthOf(shownDays),
  };
}

/** `preview` (dev only): show the year so far, before Dec 26 and under the 14-day minimum. */
export interface RecapOptions {
  preview?: boolean;
}

/**
 * The recap of `year` from history, or null when it is not open yet (§5.1) or has
 * fewer than `RECAP_MIN_DAYS` days shown up. Each input's `state` is `evaluate()`d for `today`.
 */
export function buildRecap(
  habits: RecapHabitInput[],
  year: number,
  today: ISODate,
  options: RecapOptions = {},
): Recap | null {
  const recap = yearRecap(habits, year, today, options.preview);
  if (recap === null) return null;
  const last = yearRecap(habits, year - 1, today);
  return {
    ...recap,
    previous:
      last === null
        ? null
        : { daysShownUp: last.daysShownUp, entries: last.entries, levelUps: last.levelUps },
  };
}

/** The years that have a recap, newest first. */
export function recapYears(habits: RecapHabitInput[], today: ISODate): number[] {
  if (habits.length === 0) return [];
  const first = Math.min(...habits.map((h) => yearOf(h.habit.createdOn)));
  const years: number[] = [];
  for (let year = yearOf(today); year >= first; year--) {
    if (yearRecap(habits, year, today) !== null) years.push(year);
  }
  return years;
}
