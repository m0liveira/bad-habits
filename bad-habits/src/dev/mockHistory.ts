import { MOCK_ID_PREFIX } from '@/backup/mockIds';
import {
  addDays,
  classifyPeriod,
  compareISO,
  daysInRange,
  diffDays,
  enumeratePeriods,
  evaluate,
  initialProgress,
  judgePeriod,
  ladderFor,
  mapLevelOnRevision,
  parseISO,
  periodRangeFor,
  statusWindows,
  stepProgress,
} from '@/domain/engine';
import { emptyDraft } from '@/domain/habitForm';
import type {
  Decision,
  DecisionPayload,
  DecisionType,
  Habit,
  ISODate,
  LogEntry,
  PeriodRange,
  Reminder,
  Revision,
  Weekday,
} from '@/domain/types';
import type { Acknowledgement } from '@/state/acknowledgements';

/** What the person would have filled in on the form, and the day they did. */
export interface MockSpec {
  /** Ends the habit's id; it also seeds its amounts. */
  key: string;
  name: string;
  icon: string;
  kind: Habit['kind'];
  measure: Habit['measure'];
  period: Habit['period'];
  units?: [many: string, one: string];
  why?: string;
  identity?: string;
  createdOn: ISODate;
  goal: Goal;
  reminder?: { time: string; daysMask?: number; whenWhere?: string };
  /** Entries in a period; `each` logs a count one by one. */
  entries?: number | 'each' | ((p: MockPeriod) => number | 'each');
  /** What the person chose at every finish; left out, the finish is left waiting. */
  onFinish?: { raiseBy: number } | 'guard';
}

export type Goal = Partial<
  Pick<Revision, 'finalGoal' | 'startPercent' | 'baseline' | 'limit' | 'target' | 'finalTotal'>
>;

/** A period about to be lived through. */
export interface MockPeriod {
  range: PeriodRange;
  /** Counted from the first period of this stretch. */
  index: number;
  /** How many periods before the one that holds the last day of this stretch. */
  ago: number;
  target: number;
  /** Where an even pace would be on the last day lived in this period. */
  pace: number;
  /** The smallest amount that looks typed: 50 cents spent, 5 euros saved, else one. */
  unit: number;
  /** The next of this period's numbers in [0, 1): the same for the same habit and date. */
  rand(): number;
}

export interface MockHistory {
  habit: Habit;
  revisions: Revision[];
  logs: LogEntry[];
  decisions: Decision[];
  reminder: Reminder;
  finishSeen: boolean;
  /**
   * Logs from where the history ended up to `end`. `closed` gives the total of each period that is
   * over by then, `open` that of the one that holds `end`.
   */
  live(end: ISODate, closed: (p: MockPeriod) => number, open?: (p: MockPeriod) => number): void;
  complete(on: ISODate): void;
  archive(on: ISODate): void;
  restore(on: ISODate): void;
  restart(on: ISODate, goal: Goal): void;
}

/** FNV-1a into mulberry32: small, and the same on every phone. */
function randomOf(seed: string): () => number {
  let state = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 0x01000193);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** `total` in `count` uneven parts that add up to it. */
function split(total: number, count: number, p: MockPeriod): number[] {
  const n = Math.max(1, Math.min(count, Math.floor(total / p.unit)));
  const even = Math.floor(total / n / p.unit) * p.unit;
  const parts = new Array<number>(n).fill(even);
  for (let i = 0; i + 1 < n; i += 2) {
    const shift = Math.floor((p.rand() * 0.4 * even) / p.unit) * p.unit;
    parts[i] += shift;
    parts[i + 1] -= shift;
  }
  parts[n - 1] += total - even * n;
  return parts;
}

/**
 * A habit made and used the way the app would have recorded it: the same rows on the same days.
 * Level changes are followed with the engine's own steps, so that amounts fit the target of their
 * day and a finish is answered on the day after it.
 */
export function mockHistory(spec: MockSpec, weekStart: Weekday, today: ISODate): MockHistory {
  const id = `${MOCK_ID_PREFIX}${spec.key}`;
  const habit: Habit = {
    id,
    name: spec.name,
    icon: spec.icon,
    unit: spec.units?.[0] ?? null,
    unitOne: spec.units?.[1] ?? null,
    kind: spec.kind,
    measure: spec.measure,
    period: spec.period,
    weekStart,
    why: spec.why ?? null,
    identity: spec.identity ?? null,
    createdOn: spec.createdOn,
    status: 'active',
    sortOrder: 0,
  };
  const { kind, measure, period } = habit;
  const revisions: Revision[] = [];
  const logs: LogEntry[] = [];
  const decisions: Decision[] = [];
  let ladder: number[] = [];
  let progress = initialProgress;
  let cursor = spec.createdOn;

  const revise = (effectiveFrom: ISODate, goal: Goal, startTarget: number | null): void => {
    const revision: Revision = {
      id: `${id}-r${revisions.length + 1}`,
      habitId: id,
      effectiveFrom,
      finalGoal: null,
      startPercent: null,
      baseline: null,
      limit: null,
      target: null,
      finalTotal: null,
      ...goal,
      startTarget,
      endless: kind === 'fixed' && !goal.finalTotal,
    };
    revisions.push(revision);
    ladder = ladderFor(kind, measure, revision);
  };
  const decide = (type: DecisionType, at: ISODate, payload: DecisionPayload = null): void => {
    const seq = decisions.length + 1;
    decisions.push({ id: `${id}-d${seq}`, habitId: id, type, at, payload, seq });
  };

  /** Entries through the day, in local time; today's are early, so they are not still to come. */
  const log = (date: ISODate, values: number[], rand: () => number): void => {
    const { y, m, d } = parseISO(date);
    values.forEach((value, i) => {
      const hour = date === today ? 6 : 8 + Math.floor((i * 13) / values.length);
      const minute = date === today ? i * 7 : Math.floor(rand() * 60);
      logs.push({
        id: `${id}-l${logs.length + 1}`,
        habitId: id,
        date,
        value,
        createdAt: new Date(y, m - 1, d, hour, minute).toISOString(),
      });
    });
  };

  const logPeriod = (p: MockPeriod, from: ISODate, to: ISODate, total: number): void => {
    if (total <= 0) return;
    const wanted = typeof spec.entries === 'function' ? spec.entries(p) : spec.entries;
    const days = diffDays(from, to) + 1;
    const usual = measure === 'check' ? 1 : Math.min(days, period === 'week' ? 3 : 5);
    const values =
      wanted === 'each' ? new Array<number>(total).fill(1) : split(total, wanted ?? usual, p);
    const byDay = new Map<ISODate, number[]>();
    values.forEach((value, i) => {
      const day = addDays(from, Math.floor(((i + 0.5) * days) / values.length));
      byDay.set(day, [...(byDay.get(day) ?? []), value]);
    });
    for (const [day, dayValues] of byDay) log(day, dayValues, p.rand);
  };

  const answerFinish = (on: ISODate): void => {
    const answer = spec.onFinish;
    if (!answer) return;
    history.finishSeen = true;
    if (answer === 'guard') {
      decide('keep_guarding', on);
      return;
    }
    const last = revisions[revisions.length - 1];
    const reached = ladder[progress.levelIndex];
    const newFinalGoal = (last.finalGoal ?? 0) + answer.raiseBy;
    decide('level_up_goal', on, { newFinalGoal });
    revise(
      periodRangeFor(on, period, weekStart).start,
      { finalGoal: newFinalGoal, startPercent: last.startPercent },
      reached,
    );
    progress = {
      ...initialProgress,
      levelIndex: mapLevelOnRevision(reached, ladder, kind),
    };
  };

  const history: MockHistory = {
    habit,
    revisions,
    logs,
    decisions,
    reminder: {
      ...emptyDraft.reminder,
      ...spec.reminder,
      habitId: id,
      enabled: spec.reminder !== undefined,
      whenWhere: spec.reminder?.whenWhere ?? null,
    },
    finishSeen: false,

    live(end, closedTotal, openTotal = () => 0) {
      const ranges = enumeratePeriods(cursor, end, period, weekStart);
      ranges.forEach((range, index) => {
        const from = compareISO(range.start, cursor) < 0 ? cursor : range.start;
        const to = compareISO(range.end, end) < 0 ? range.end : end;
        const closed = compareISO(range.end, end) < 0;
        const length = daysInRange(range);
        const target = ladder[progress.levelIndex];
        const p: MockPeriod = {
          range,
          index,
          ago: ranges.length - 1 - index,
          target,
          pace: (target * (diffDays(range.start, to) + 1)) / length,
          unit: measure !== 'money' ? 1 : kind === 'cut_down' ? 50 : 500,
          rand: randomOf(`${spec.key}/${range.start}`),
        };
        let total = closed ? closedTotal(p) : openTotal(p);
        // Started inside the period: only part of it is left. A yes/no mark can't be in parts.
        if (closed && from > range.start && measure !== 'check') {
          const part = (diffDays(from, to) + 1) / length;
          total = Math.floor((total * part) / p.unit) * p.unit;
        }
        logPeriod(p, from, to, total);
        const windows = statusWindows(decisions);
        if (!closed || kind === 'fixed') return;
        if (classifyPeriod({ range, habit, windows, today: end }) !== 'normal') return;
        const result = judgePeriod({ kind, total, target, closed });
        const stepped = stepProgress(progress, result, { ladderLength: ladder.length, period });
        progress = stepped.state;
        if (stepped.event === 'finish') answerFinish(addDays(range.end, 1));
      });
      cursor = addDays(end, 1);
    },
    complete(on) {
      decide('completed', on);
      habit.status = 'completed';
      history.finishSeen = true;
    },
    archive(on) {
      decide('archived', on);
      habit.status = 'archived';
    },
    restore(on) {
      decide('restored', on);
      habit.status = 'active';
      cursor = on;
    },
    restart(on, goal) {
      history.restore(on);
      history.finishSeen = false;
      revise(periodRangeFor(on, period, weekStart).start, goal, null);
      progress = initialProgress;
    },
  };
  revise(spec.createdOn, spec.goal, null);
  return history;
}

/** What the person has been shown of this history: all of it, but for the last `unseen` level-ups. */
export function seenBy(h: MockHistory, today: ISODate, unseen = 0): Acknowledgement {
  const { levelUpCount } = evaluate({ ...h, today });
  return { levelUpsSeen: levelUpCount - unseen, finishSeen: h.finishSeen };
}
