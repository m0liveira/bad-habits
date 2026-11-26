import { ladderFor } from './ladder';
import { addDays, compareISO, daysInRange, diffDays, enumeratePeriods } from './periods';
import { classifyPeriod, judgePeriod, statusWindows, type PeriodResult } from './periodResults';
import {
  counterGoal,
  initialProgress,
  mapLevelOnRevision,
  stepProgress,
  type LevelEvent,
  type ProgressState,
} from './progression';
import { cumulativeTotal, initialStreak, stepStreak, type StreakState } from './streak';
import type {
  Decision,
  Habit,
  ISODate,
  Kind,
  LogEntry,
  Measure,
  Period,
  PeriodRange,
  Revision,
} from '../types';

export interface PeriodSummary {
  range: PeriodRange;
  total: number;
  target: number;
  result: PeriodResult;
  levelIndex: number;
  event: LevelEvent | null;
}

export interface CurrentPeriod {
  range: PeriodRange;
  total: number;
  target: number;
  result: PeriodResult;
  dayOfPeriod: number;
  daysInPeriod: number;
  pace: number;
  onPace: boolean;
  remaining: number;
}

export interface HabitState {
  habitId: string;
  kind: Kind;
  measure: Measure;
  period: Period;
  ladder: number[];
  levelIndex: number;
  currentTarget: number;
  startTarget: number;
  startedOn: ISODate;
  counter: number;
  counterGoal: number;
  consecutiveMisses: number;
  streak: { current: number; best: number };
  periods: PeriodSummary[]; // creation → today, oldest first (completed: up to completedOn)
  current: CurrentPeriod | null; // null when completed
  lastClosedResult: PeriodResult | null;
  cumulativeTotal: number;
  finalTotal: number | null;
  finishReached: boolean;
  awaitingFinishChoice: boolean;
  levelUpCount: number;
}

export interface EvaluateInput {
  habit: Habit;
  revisions: Revision[];
  logs: LogEntry[];
  decisions: Decision[];
  today: ISODate;
}

const minISO = (a: ISODate, b: ISODate): ISODate => (compareISO(a, b) <= 0 ? a : b);

/** Sums log values per date once, so each period total costs only its own days. */
function totalsByDate(logs: LogEntry[]): Map<ISODate, number> {
  const totals = new Map<ISODate, number>();
  for (const l of logs) totals.set(l.date, (totals.get(l.date) ?? 0) + l.value);
  return totals;
}

function periodTotal(totals: Map<ISODate, number>, range: PeriodRange): number {
  let total = 0;
  for (let d = range.start; compareISO(d, range.end) <= 0; d = addDays(d, 1)) {
    total += totals.get(d) ?? 0;
  }
  return total;
}

/** The latest revision effective on or before `date`, else the earliest one. */
function revisionFor(sorted: Revision[], date: ISODate): Revision {
  let found = sorted[0];
  for (const r of sorted) {
    if (compareISO(r.effectiveFrom, date) <= 0) found = r;
  }
  return found;
}

function currentPeriod(kind: Kind, summary: PeriodSummary, today: ISODate): CurrentPeriod {
  const { range, total, target, result } = summary;
  const dayOfPeriod = diffDays(range.start, today) + 1;
  const daysInPeriod = daysInRange(range);
  const pace = (target * dayOfPeriod) / daysInPeriod;
  const cutDown = kind === 'cut_down';
  return {
    range,
    total,
    target,
    result,
    dayOfPeriod,
    daysInPeriod,
    pace,
    onPace: cutDown ? total <= target : total >= pace,
    remaining: cutDown ? target - total : Math.max(0, target - total),
  };
}

/**
 * Fixed habits with a final total finish in the first period where the running total
 * reaches it. Marks that period with a `finish` event and returns its start.
 */
function markFixedFinish(periods: PeriodSummary[], finalTotal: number): ISODate | null {
  let running = 0;
  for (const p of periods) {
    running += p.total;
    if (running >= finalTotal) {
      p.event = 'finish';
      return p.range.start;
    }
  }
  return null;
}

/** Waiting for a choice until a level-up or keep-guarding decision is made on or after the finish period. */
function awaitingChoice(decisions: Decision[], finishStart: ISODate | null): boolean {
  if (finishStart === null) return false;
  return !decisions.some(
    (d) =>
      (d.type === 'level_up_goal' || d.type === 'keep_guarding') &&
      compareISO(d.at, finishStart) >= 0,
  );
}

/**
 * Replays the habit's history period by period and derives its state. Only closed
 * periods (ended before today and before the completion date) feed progression
 * and the streak; the open period is judged for display only.
 */
export function evaluate(input: EvaluateInput): HabitState {
  const { habit, decisions, today } = input;
  if (input.revisions.length === 0) throw new Error(`Habit ${habit.id} has no revisions`);
  const { kind, period } = habit;
  const revisions = [...input.revisions].sort((a, b) =>
    compareISO(a.effectiveFrom, b.effectiveFrom),
  );
  const windows = statusWindows(decisions);
  const { completedOn } = windows;
  const evalEnd = completedOn === null ? today : minISO(today, completedOn);
  const logs = input.logs.filter(
    (l) => compareISO(l.date, habit.createdOn) >= 0 && compareISO(l.date, evalEnd) <= 0,
  );
  const totals = totalsByDate(logs);

  let revision = revisions[0];
  let ladder = ladderFor(kind, habit.measure, revision);
  const startTarget = ladder[0];
  let progress: ProgressState = initialProgress;
  let streak: StreakState = initialStreak;
  let levelUpCount = 0;
  let finishStart: ISODate | null = null;
  let lastClosedResult: PeriodResult | null = null;
  const periods: PeriodSummary[] = [];

  for (const range of enumeratePeriods(habit.createdOn, evalEnd, period, habit.weekStart)) {
    const next = revisionFor(revisions, range.start);
    if (next !== revision) {
      const newLadder = ladderFor(kind, habit.measure, next);
      const levelIndex = mapLevelOnRevision(ladder[progress.levelIndex], newLadder, kind);
      const sameFinish = newLadder[newLadder.length - 1] === ladder[ladder.length - 1];
      // A new final goal after the finish starts a new journey: counter and finish reset.
      // Any other edit keeps the counter.
      const newJourney = progress.finishReached && !sameFinish;
      progress = {
        ...progress,
        levelIndex,
        counter: newJourney ? 0 : progress.counter,
        finishReached: progress.finishReached && sameFinish,
      };
      if (!sameFinish) finishStart = null;
      revision = next;
      ladder = newLadder;
    }

    const levelIndex = progress.levelIndex;
    const target = ladder[levelIndex];
    const total = periodTotal(totals, range);
    const closed =
      compareISO(range.end, today) < 0 &&
      (completedOn === null || compareISO(range.end, completedOn) < 0);
    const kindOfPeriod = classifyPeriod({ range, habit, windows, today });
    const result: PeriodResult =
      kindOfPeriod === 'normal' ? judgePeriod({ kind, total, target, closed }) : kindOfPeriod;

    let event: LevelEvent | null = null;
    if (closed) {
      if (kind !== 'fixed') {
        const stepped = stepProgress(progress, result, { ladderLength: ladder.length, period });
        progress = stepped.state;
        event = stepped.event;
        if (event === 'level_up') levelUpCount++;
        if (event === 'finish') finishStart = range.start;
      }
      streak = stepStreak(streak, result);
      if (result === 'good' || result === 'miss') lastClosedResult = result;
    }
    periods.push({ range, total, target, result, levelIndex, event });
  }

  const fixed = kind === 'fixed';
  const cumulative = cumulativeTotal(logs, evalEnd);
  const finalTotal = fixed && !revision.endless && revision.finalTotal ? revision.finalTotal : null;
  let finishReached = progress.finishReached;
  if (fixed) {
    finishReached = finalTotal !== null && cumulative >= finalTotal;
    finishStart = finishReached ? markFixedFinish(periods, finalTotal ?? 0) : null;
  }
  const last = periods[periods.length - 1];

  return {
    habitId: habit.id,
    kind,
    measure: habit.measure,
    period,
    ladder,
    levelIndex: progress.levelIndex,
    currentTarget: ladder[progress.levelIndex],
    startTarget,
    startedOn: habit.createdOn,
    counter: fixed ? 0 : progress.counter,
    counterGoal: fixed ? 0 : counterGoal(progress.levelIndex, ladder.length, period),
    consecutiveMisses: fixed ? streak.consecutiveMisses : progress.consecutiveMisses,
    streak: { current: streak.current, best: streak.best },
    periods,
    current: completedOn !== null || last === undefined ? null : currentPeriod(kind, last, today),
    lastClosedResult,
    cumulativeTotal: cumulative,
    finalTotal,
    finishReached,
    awaitingFinishChoice:
      finishReached && habit.status === 'active' && awaitingChoice(decisions, finishStart),
    levelUpCount,
  };
}
