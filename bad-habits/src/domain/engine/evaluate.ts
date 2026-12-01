import { ladderFor } from './ladder';
import { addDays, compareISO, daysInRange, diffDays, enumeratePeriods } from './periods';
import {
  classifyPeriod,
  decisionsSinceRestart,
  holdsRestart,
  judgePeriod,
  statusWindows,
  type PeriodResult,
} from './periodResults';
import {
  counterGoal,
  initialProgress,
  mapLevelOnRevision,
  stepProgress,
  type LevelEvent,
  type ProgressState,
} from './progression';
import { revisionInEffect } from './revisions';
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
  startTarget: number; // the current journey's first step
  startedOn: ISODate; // the current journey's first day: the latest restart, else creation
  counter: number;
  counterGoal: number;
  consecutiveMisses: number;
  streak: { current: number; best: number };
  periods: PeriodSummary[]; // creation → today, oldest first (completed: up to completedOn)
  journeyPeriods: PeriodSummary[]; // `periods` from the one holding startedOn on
  current: CurrentPeriod | null; // null when completed
  lastClosedResult: PeriodResult | null;
  cumulativeTotal: number; // logs from startedOn on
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

/** Where a journey begins: the first step of its revision's ladder, nothing counted, not finished. */
function startJourney(
  kind: Kind,
  measure: Measure,
  revision: Revision,
): { revision: Revision; ladder: number[]; startTarget: number; progress: ProgressState } {
  const ladder = ladderFor(kind, measure, revision);
  return { revision, ladder, startTarget: ladder[0], progress: initialProgress };
}

/**
 * Fixed habits with a final total finish in the first period of the journey where the running
 * total of its logs reaches it. Marks that period with a `finish` event and returns its start.
 */
function markFixedFinish(
  journeyPeriods: PeriodSummary[],
  journeyLogs: LogEntry[],
  finalTotal: number,
): ISODate | null {
  const totals = totalsByDate(journeyLogs);
  let running = 0;
  for (const p of journeyPeriods) {
    running += periodTotal(totals, p.range);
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
 * and the streak; the open period is judged for display only. Restarting a completed
 * habit starts a new journey: levels start over, while the streak, the best streak and
 * the level-up count run on.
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
  const startedOn = windows.restartedOn[windows.restartedOn.length - 1] ?? habit.createdOn;

  let { revision, ladder, startTarget, progress } = startJourney(kind, habit.measure, revisions[0]);
  let streak: StreakState = initialStreak;
  let levelUpCount = 0;
  let finishStart: ISODate | null = null;
  let lastClosedResult: PeriodResult | null = null;
  const periods: PeriodSummary[] = [];

  for (const range of enumeratePeriods(habit.createdOn, evalEnd, period, habit.weekStart)) {
    const next = revisionInEffect(revisions, range.start);
    if (holdsRestart(windows, range)) {
      ({ revision, ladder, startTarget, progress } = startJourney(kind, habit.measure, next));
      finishStart = null;
    } else if (next !== revision) {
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
  const journeyPeriods = periods.filter((p) => compareISO(p.range.end, startedOn) >= 0);
  const cumulative = cumulativeTotal(logs, evalEnd, startedOn);
  const finalTotal = fixed && !revision.endless && revision.finalTotal ? revision.finalTotal : null;
  let finishReached = progress.finishReached;
  if (fixed) {
    finishReached = finalTotal !== null && cumulative >= finalTotal;
    const journeyLogs = logs.filter((l) => compareISO(l.date, startedOn) >= 0);
    finishStart = finishReached
      ? markFixedFinish(journeyPeriods, journeyLogs, finalTotal ?? 0)
      : null;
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
    startedOn,
    counter: fixed ? 0 : progress.counter,
    counterGoal: fixed ? 0 : counterGoal(progress.levelIndex, ladder.length, period),
    consecutiveMisses: fixed ? streak.consecutiveMisses : progress.consecutiveMisses,
    streak: { current: streak.current, best: streak.best },
    periods,
    journeyPeriods,
    current: completedOn !== null || last === undefined ? null : currentPeriod(kind, last, today),
    lastClosedResult,
    cumulativeTotal: cumulative,
    finalTotal,
    finishReached,
    awaitingFinishChoice:
      finishReached &&
      habit.status === 'active' &&
      awaitingChoice(decisionsSinceRestart(decisions), finishStart),
    levelUpCount,
  };
}
