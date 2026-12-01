import {
  dailyLogs,
  makeDecision,
  makeHabit,
  makeLog,
  makeRevision,
} from '../../../../test/factories';
import { evaluate, type EvaluateInput, type PeriodSummary } from '../evaluate';
import { addDays, diffDays, periodRangeFor } from '../periods';
import type { Decision, Habit, ISODate, LogEntry, Period, Revision } from '../../types';

const READ_LADDER = [6, 12, 18, 24, 30];

/** Logs meeting each level of the read ladder in turn: 14 days per level, 28 at the last. */
function journeyLogs(days: number): LogEntry[] {
  const logs: LogEntry[] = [];
  for (let i = 0; i < days; i++) {
    const value = READ_LADDER[Math.min(Math.floor(i / 14), READ_LADDER.length - 1)];
    logs.push(makeLog(addDays('2026-11-01', i), value));
  }
  return logs;
}

function input(overrides: Partial<EvaluateInput> & { today: string }): EvaluateInput {
  return {
    habit: makeHabit(),
    revisions: [makeRevision()],
    logs: [],
    decisions: [],
    ...overrides,
  };
}

const fixedRevision = (overrides: Partial<Revision> = {}): Revision =>
  makeRevision({ finalGoal: null, startPercent: null, target: 10000, endless: true, ...overrides });

const fixedWeeklyMoney = (overrides: Partial<Habit> = {}): Habit =>
  makeHabit({
    kind: 'fixed',
    measure: 'money',
    period: 'week',
    createdOn: '2026-11-02',
    ...overrides,
  });

describe('evaluate: build up journey', () => {
  it('levels up after 14 good days', () => {
    const s = evaluate(
      input({ logs: dailyLogs('2026-11-01', '2026-11-14', 6), today: '2026-11-15' }),
    );
    expect(s.ladder).toEqual(READ_LADDER);
    expect(s.levelIndex).toBe(1);
    expect(s.currentTarget).toBe(12);
    expect(s.counter).toBe(0);
    expect(s.counterGoal).toBe(14);
    expect(s.levelUpCount).toBe(1);
    expect(s.startTarget).toBe(6);
    expect(s.startedOn).toBe('2026-11-01');
    expect(s.periods).toHaveLength(15);
    expect(s.periods[13]).toMatchObject({ result: 'good', levelIndex: 0, event: 'level_up' });
    expect(s.current).toMatchObject({ range: { start: '2026-11-15', end: '2026-11-15' } });
    expect(s.current?.target).toBe(12);
    expect(s.streak).toEqual({ current: 14, best: 14 });
    expect(s.lastClosedResult).toBe('good');
  });

  it('reaches the finish after about 12 weeks and waits for a choice', () => {
    const s = evaluate(input({ logs: journeyLogs(84), today: '2027-01-24' }));
    expect(s.levelIndex).toBe(4);
    expect(s.currentTarget).toBe(30);
    expect(s.counterGoal).toBe(28);
    expect(s.levelUpCount).toBe(4);
    expect(s.finishReached).toBe(true);
    expect(s.awaitingFinishChoice).toBe(true);
    expect(s.periods[83].event).toBe('finish');
    expect(s.finalTotal).toBeNull();
  });

  it('is not finished one day short', () => {
    const s = evaluate(input({ logs: journeyLogs(83), today: '2027-01-23' }));
    expect(s.finishReached).toBe(false);
    expect(s.awaitingFinishChoice).toBe(false);
    expect(s.counter).toBe(27);
  });
});

describe('evaluate: backfill', () => {
  const withGap = dailyLogs('2026-11-01', '2026-11-14', 6).filter((l) => l.date !== '2026-11-07');

  it('treats a missing day as a single forgiven miss', () => {
    const s = evaluate(input({ logs: withGap, today: '2026-11-15' }));
    expect(s.levelIndex).toBe(0);
    expect(s.counter).toBe(13);
    expect(s.consecutiveMisses).toBe(0);
    expect(s.periods[6].result).toBe('miss');
  });

  it('corrects history when the missing day is logged later', () => {
    const s = evaluate(
      input({ logs: [...withGap, makeLog('2026-11-07', 6)], today: '2026-11-15' }),
    );
    expect(s.levelIndex).toBe(1);
    expect(s.periods[6].result).toBe('good');
  });
});

describe('evaluate: cut down', () => {
  const habit = makeHabit({
    kind: 'cut_down',
    measure: 'count',
    period: 'week',
    createdOn: '2026-11-02',
  });
  const revisions = [makeRevision({ finalGoal: null, startPercent: null, baseline: 5, limit: 0 })];
  const week1 = [makeLog('2026-11-03', 2), makeLog('2026-11-06', 2)];
  const week2 = dailyLogs('2026-11-09', '2026-11-13', 1);

  it('judges a closed week under the target as good and an exceeded current week as a miss', () => {
    const s = evaluate({
      habit,
      revisions,
      logs: [...week1, ...week2],
      decisions: [],
      today: '2026-11-13',
    });
    expect(s.ladder).toEqual([4, 3, 2, 1, 0]);
    expect(s.periods[0]).toMatchObject({ total: 4, target: 4, result: 'good' });
    expect(s.current).toMatchObject({
      total: 5,
      target: 4,
      result: 'miss',
      remaining: -1,
      onPace: false,
    });
    expect(s.lastClosedResult).toBe('good');
    // An open miss changes nothing until the week ends.
    expect(s.consecutiveMisses).toBe(0);
    expect(s.counter).toBe(1);
  });

  it('is back in progress once a log is deleted', () => {
    const s = evaluate({
      habit,
      revisions,
      logs: [...week1, ...week2.slice(1)],
      decisions: [],
      today: '2026-11-13',
    });
    expect(s.current).toMatchObject({
      total: 4,
      result: 'in_progress',
      remaining: 0,
      onPace: true,
    });
  });
});

describe('evaluate: pace', () => {
  it('computes the pace for the current week', () => {
    const s = evaluate(
      input({
        habit: fixedWeeklyMoney(),
        revisions: [fixedRevision()],
        logs: [makeLog('2026-11-02', 4000)],
        today: '2026-11-05',
      }),
    );
    const current = s.current!;
    expect(current.dayOfPeriod).toBe(4);
    expect(current.daysInPeriod).toBe(7);
    expect(current.pace).toBeCloseTo(5714.29, 1);
    expect(current.onPace).toBe(false);
    expect(current.remaining).toBe(6000);
    expect(s.ladder).toEqual([10000]);
    expect(s.levelIndex).toBe(0);
    expect(s.counter).toBe(0);
    expect(s.counterGoal).toBe(0);
    expect(s.finalTotal).toBeNull();
    expect(s.finishReached).toBe(false);
  });
});

describe('evaluate: fixed with a final total', () => {
  const habit = fixedWeeklyMoney();
  const revisions = [fixedRevision({ endless: false, finalTotal: 200000 })];

  it('sums logs without carrying overflow into the next target', () => {
    const logs = [
      makeLog('2026-11-02', 13000),
      makeLog('2026-11-09', 10000),
      makeLog('2026-11-16', 10000),
      makeLog('2026-11-23', 10000),
      makeLog('2026-11-30', 10000),
      makeLog('2026-12-07', 11000),
    ];
    const s = evaluate({ habit, revisions, logs, decisions: [], today: '2026-12-10' });
    expect(s.cumulativeTotal).toBe(64000);
    expect(s.finalTotal).toBe(200000);
    expect(s.finishReached).toBe(false);
    expect(s.periods[0]).toMatchObject({ total: 13000, result: 'good' });
    expect(s.periods[1]).toMatchObject({ target: 10000, result: 'good' });
    expect(s.streak).toEqual({ current: 5, best: 5 });
  });

  it('finishes when the cumulative total reaches the final total', () => {
    const logs = [makeLog('2026-11-02', 150000), makeLog('2026-11-10', 50000)];
    const s = evaluate({ habit, revisions, logs, decisions: [], today: '2026-11-20' });
    expect(s.finishReached).toBe(true);
    expect(s.awaitingFinishChoice).toBe(true);
    expect(s.periods[1].event).toBe('finish');
    expect(s.consecutiveMisses).toBe(0);
  });

  it('stops waiting once a level-up decision is made after the finish', () => {
    const logs = [makeLog('2026-11-02', 150000), makeLog('2026-11-10', 50000)];
    const decisions = [makeDecision('level_up_goal', '2026-11-16', { newFinalTotal: 400000 })];
    const s = evaluate({ habit, revisions, logs, decisions, today: '2026-11-20' });
    expect(s.finishReached).toBe(true);
    expect(s.awaitingFinishChoice).toBe(false);
  });
});

describe('evaluate: revisions', () => {
  const logs = [...journeyLogs(42), ...dailyLogs('2026-12-13', '2026-12-15', 24)];

  it('lands on the last level when a revision lowers the goal, keeping the counter', () => {
    const before = evaluate(input({ logs, today: '2026-12-16' }));
    expect(before.levelIndex).toBe(3);
    expect(before.currentTarget).toBe(24);
    expect(before.counter).toBe(3);

    const s = evaluate(
      input({
        logs,
        // Out of order on purpose: the engine sorts by effectiveFrom.
        revisions: [
          makeRevision({ id: 'rev-2', effectiveFrom: '2026-12-16', finalGoal: 20 }),
          makeRevision(),
        ],
        today: '2026-12-16',
      }),
    );
    expect(s.ladder).toEqual([4, 8, 12, 16, 20]);
    expect(s.currentTarget).toBe(20);
    expect(s.levelIndex).toBe(s.ladder.length - 1);
    expect(s.counter).toBe(3);
    expect(s.current?.target).toBe(20);
    expect(s.startTarget).toBe(6);
  });

  it('continues from the current target after a level-up decision', () => {
    const s = evaluate(
      input({
        logs: journeyLogs(84),
        revisions: [
          makeRevision(),
          makeRevision({
            id: 'rev-2',
            effectiveFrom: '2027-01-24',
            finalGoal: 60,
            startTarget: 30,
          }),
        ],
        decisions: [makeDecision('level_up_goal', '2027-01-24', { newFinalGoal: 60 })],
        today: '2027-01-24',
      }),
    );
    expect(s.ladder).toEqual([30, 42, 54, 60]);
    expect(s.levelIndex).toBe(0);
    expect(s.currentTarget).toBe(30);
    expect(s.finishReached).toBe(false);
    expect(s.awaitingFinishChoice).toBe(false);
    expect(s.counter).toBe(0);
  });

  describe('a new journey after a level-up decision', () => {
    const levelUp = (extraLogs: LogEntry[], today: string) =>
      evaluate(
        input({
          logs: [...journeyLogs(84), ...extraLogs],
          revisions: [
            makeRevision(),
            makeRevision({
              id: 'rev-2',
              effectiveFrom: '2027-01-24',
              finalGoal: 60,
              startTarget: 30,
            }),
          ],
          decisions: [makeDecision('level_up_goal', '2027-01-24', { newFinalGoal: 60 })],
          today,
        }),
      );

    it('starts the counter from 0, so one good day does not level up', () => {
      const s = levelUp([makeLog('2027-01-24', 30)], '2027-01-25');
      expect(s.levelIndex).toBe(0);
      expect(s.counter).toBe(1);
      expect(s.levelUpCount).toBe(4);
    });

    it('levels up only after 14 good days at the new level', () => {
      const thirteen = levelUp(dailyLogs('2027-01-24', '2027-02-05', 30), '2027-02-06');
      expect(thirteen.levelIndex).toBe(0);
      expect(thirteen.counter).toBe(13);

      const fourteen = levelUp(dailyLogs('2027-01-24', '2027-02-06', 30), '2027-02-07');
      expect(fourteen.levelIndex).toBe(1);
      expect(fourteen.currentTarget).toBe(42);
      expect(fourteen.counter).toBe(0);
      expect(fourteen.periods[fourteen.periods.length - 2].event).toBe('level_up');
    });
  });

  it('starts a new journey at the last level when a revision after finish lowers the final goal', () => {
    const s = evaluate(
      input({
        logs: journeyLogs(84),
        revisions: [
          makeRevision(),
          makeRevision({ id: 'rev-2', effectiveFrom: '2027-01-24', finalGoal: 20 }),
        ],
        today: '2027-01-24',
      }),
    );
    expect(s.ladder).toEqual([4, 8, 12, 16, 20]);
    expect(s.levelIndex).toBe(s.ladder.length - 1);
    expect(s.counter).toBe(0);
    expect(s.counterGoal).toBe(28);
    expect(s.finishReached).toBe(false);
    expect(s.awaitingFinishChoice).toBe(false);
  });

  it('keeps the counter on an ordinary mid-journey goal edit', () => {
    const logs = [
      ...dailyLogs('2026-11-01', '2026-11-14', 6),
      ...dailyLogs('2026-11-15', '2026-11-19', 12),
    ];
    const before = evaluate(input({ logs, today: '2026-11-20' }));
    expect(before.levelIndex).toBe(1);
    expect(before.counter).toBe(5);

    const s = evaluate(
      input({
        logs,
        revisions: [
          makeRevision(),
          makeRevision({ id: 'rev-2', effectiveFrom: '2026-11-20', finalGoal: 40 }),
        ],
        today: '2026-11-20',
      }),
    );
    expect(s.ladder).toEqual([8, 16, 24, 32, 40]);
    expect(s.levelIndex).toBe(0);
    expect(s.counter).toBe(5);
  });

  it('throws when the habit has no revisions', () => {
    expect(() => evaluate(input({ revisions: [], today: '2026-11-02' }))).toThrow();
  });
});

describe('evaluate: archive and completion', () => {
  const logs = dailyLogs('2026-11-01', '2026-11-10', 6);

  it('skips archived days and resumes where it left off', () => {
    const before = evaluate(input({ logs, today: '2026-11-11' }));
    const decisions = [
      makeDecision('archived', '2026-11-11'),
      makeDecision('restored', '2026-12-01'),
    ];
    const s = evaluate(input({ logs, decisions, today: '2026-12-02' }));
    const archived = s.periods.filter(
      (p) => p.range.start >= '2026-11-11' && p.range.start <= '2026-11-30',
    );
    expect(archived).toHaveLength(20);
    expect(archived.every((p) => p.result === 'skipped')).toBe(true);
    expect(s.periods.find((p) => p.range.start === '2026-12-01')?.result).toBe('warmup');
    expect(before.counter).toBe(10);
    expect(s.levelIndex).toBe(before.levelIndex);
    expect(s.counter).toBe(before.counter);
    expect(s.streak).toEqual(before.streak);
    expect(s.consecutiveMisses).toBe(before.consecutiveMisses);
  });

  it('leaves an unlogged completion day open, so it does not break the streak', () => {
    const s = evaluate(
      input({
        habit: makeHabit({ status: 'completed' }),
        logs,
        decisions: [makeDecision('completed', '2026-11-11')],
        today: '2026-11-20',
      }),
    );
    expect(s.periods).toHaveLength(11);
    expect(s.periods[10]).toMatchObject({ range: { start: '2026-11-11' }, result: 'in_progress' });
    expect(s.streak).toEqual({ current: 10, best: 10 });
    expect(s.lastClosedResult).toBe('good');
    expect(s.counter).toBe(10);
    expect(s.consecutiveMisses).toBe(0);
  });

  it('freezes at the completion date', () => {
    const s = evaluate(
      input({
        habit: makeHabit({ status: 'completed' }),
        logs: [...logs, makeLog('2026-12-20', 30)],
        decisions: [makeDecision('completed', '2026-12-01')],
        today: '2027-01-01',
      }),
    );
    expect(s.periods[s.periods.length - 1].range.end).toBe('2026-12-01');
    expect(s.current).toBeNull();
    expect(s.cumulativeTotal).toBe(60);
    expect(s.lastClosedResult).toBe('miss');
  });

  it('leaves a partial completion week unjudged', () => {
    const s = evaluate(
      input({
        habit: fixedWeeklyMoney({ status: 'completed' }),
        revisions: [fixedRevision()],
        logs: [makeLog('2026-11-02', 10000)],
        decisions: [makeDecision('completed', '2026-11-11')],
        today: '2026-12-01',
      }),
    );
    expect(s.periods.map((p) => p.result)).toEqual(['good', 'in_progress']);
    expect(s.current).toBeNull();
  });
});

describe('evaluate: logs outside the habit lifetime', () => {
  it('ignores logs dated before creation in both period and cumulative totals', () => {
    const s = evaluate(
      input({
        habit: fixedWeeklyMoney(),
        revisions: [fixedRevision({ endless: false, finalTotal: 20000 })],
        logs: [makeLog('2026-11-01', 15000), makeLog('2026-11-03', 10000)],
        today: '2026-11-05',
      }),
    );
    expect(s.cumulativeTotal).toBe(10000);
    expect(s.periods[0].total).toBe(10000);
    expect(s.finishReached).toBe(false);
  });
});

/** The start of `count` periods in a row, from the one holding `from`. */
function periodStarts(from: ISODate, count: number, period: Period): ISODate[] {
  const starts: ISODate[] = [];
  let { start, end } = periodRangeFor(from, period, 1);
  while (starts.length < count) {
    starts.push(start);
    ({ start, end } = periodRangeFor(addDays(end, 1), period, 1));
  }
  return starts;
}

interface RestartCase {
  period: Period;
  createdOn: ISODate;
  /** Good periods needed to level up from 24 to 30 and then finish. */
  levelUp: number;
  finish: number;
  completedOn: ISODate;
  restartedOn: ISODate;
  restartStart: ISODate; // the start of the period holding the restart
  nextStart: ISODate; // the start of the one after it
}

// A 24 → 30 habit, held without a miss until it finishes and is marked completed. The
// weekly and monthly ones complete and restart in the middle of a period.
const RESTARTS: RestartCase[] = [
  {
    period: 'day',
    createdOn: '2026-11-01',
    levelUp: 14,
    finish: 28,
    completedOn: '2026-12-13',
    restartedOn: '2026-12-20',
    restartStart: '2026-12-20',
    nextStart: '2026-12-21',
  },
  {
    period: 'week',
    createdOn: '2026-11-02',
    levelUp: 4,
    finish: 8,
    completedOn: '2027-01-26',
    restartedOn: '2027-02-11',
    restartStart: '2027-02-08',
    nextStart: '2027-02-15',
  },
  {
    period: 'month',
    createdOn: '2026-01-01',
    levelUp: 2,
    finish: 4,
    completedOn: '2026-07-10',
    restartedOn: '2026-09-15',
    restartStart: '2026-09-01',
    nextStart: '2026-10-01',
  },
];

describe.each(RESTARTS)('evaluate: restart of a $period habit', (c) => {
  const { period, createdOn, completedOn, restartedOn, restartStart, nextStart } = c;
  const length = c.levelUp + c.finish;
  const habit = makeHabit({ period, createdOn });
  const firstRevision = makeRevision({ effectiveFrom: createdOn, startTarget: 24 });
  // Its first level (10) is below the old final target: mapping the old level would give 30.
  const newGoal = makeRevision({
    id: 'rev-2',
    effectiveFrom: restartStart,
    finalGoal: 50,
  });
  const sameGoal = { ...firstRevision, id: 'rev-2', effectiveFrom: restartStart };
  const firstLogs = periodStarts(createdOn, length, period).map((d) => makeLog(d, 30));
  const goodFrom = (from: ISODate, count: number, value: number) =>
    periodStarts(from, count, period).map((d) => makeLog(d, value));
  const complete = makeDecision('completed', completedOn);
  const restart = makeDecision('restored', restartedOn);

  const run = (o: Partial<EvaluateInput> = {}) =>
    evaluate({
      habit,
      revisions: [firstRevision, newGoal],
      logs: firstLogs,
      decisions: [complete, restart],
      today: restartedOn,
      ...o,
    });
  const beforeRestart = run({
    habit: { ...habit, status: 'completed' },
    revisions: [firstRevision],
    decisions: [complete],
  });
  /** A day on which `count` periods after the restart one have closed. */
  const afterPeriods = (count: number): ISODate =>
    periodStarts(nextStart, count + 1, period)[count];

  it('a restarted habit is active at level 1 of the new goal', () => {
    expect(beforeRestart).toMatchObject({ current: null, finishReached: true, levelIndex: 1 });
    const s = run();
    expect(s.current).toMatchObject({ range: { start: restartStart }, target: 10 });
    expect(s.ladder).toEqual([10, 20, 30, 40, 50]);
    expect(s).toMatchObject({
      levelIndex: 0,
      currentTarget: 10,
      counter: 0,
      counterGoal: c.levelUp,
      consecutiveMisses: 0,
      finishReached: false,
      awaitingFinishChoice: false,
    });
  });

  it('the same goal again starts over too', () => {
    const s = run({ revisions: [firstRevision, sameGoal] });
    expect(s.ladder).toEqual([24, 30]);
    expect(s).toMatchObject({
      levelIndex: 0,
      currentTarget: 24,
      counter: 0,
      finishReached: false,
      awaitingFinishChoice: false,
    });
    // Even when no revision was written at all.
    expect(run({ revisions: [firstRevision] })).toMatchObject({ levelIndex: 0, counter: 0 });
  });

  it('the completed stretch is skipped and the restart period is a warm-up', () => {
    const s = run({
      logs: [...firstLogs, makeLog(restartedOn, 50)],
      today: afterPeriods(0),
    });
    const gap = s.periods.filter((p) => p.range.end >= completedOn && p.range.start < restartStart);
    expect(gap.length).toBeGreaterThan(1);
    expect(gap.every((p) => p.result === 'skipped')).toBe(true);
    const warmup = s.periods.find((p) => p.range.start === restartStart);
    expect(warmup).toMatchObject({ result: 'warmup', target: 10, levelIndex: 0, event: null });
    // Closed and over its target, the warm-up still counts for nothing.
    expect(s.counter).toBe(0);
    expect(s.current).toMatchObject({ range: { start: nextStart }, result: 'in_progress' });
  });

  it('the streak carries over the gap and best is kept', () => {
    expect(beforeRestart.streak).toEqual({ current: length, best: length });
    expect(run().streak).toEqual({ current: length, best: length });
    const s = run({
      logs: [...firstLogs, ...goodFrom(nextStart, 1, 10)],
      today: afterPeriods(1),
    });
    expect(s.streak).toEqual({ current: length + 1, best: length + 1 });
    const lost = run({ today: afterPeriods(2) });
    expect(lost.streak).toEqual({ current: 0, best: length });
  });

  it('level-ups before the restart still count', () => {
    expect(beforeRestart.levelUpCount).toBe(1);
    expect(run().levelUpCount).toBe(1);
    const s = run({
      logs: [...firstLogs, ...goodFrom(nextStart, c.levelUp, 10)],
      today: afterPeriods(c.levelUp),
    });
    expect(s).toMatchObject({ levelUpCount: 2, levelIndex: 1, currentTarget: 20 });
  });

  it("old logs stay in the periods' totals", () => {
    // A log made inside the gap (by a backfill) keeps its place too.
    const logs = [...firstLogs, makeLog(completedOn, 7), makeLog(restartedOn, 5)];
    const s = run({ logs });
    expect(s.periods.slice(0, length)).toEqual(beforeRestart.periods.slice(0, length));
    expect(s.periods.reduce((sum, p) => sum + p.total, 0)).toBe(length * 30 + 12);
  });

  it("startedOn and startTarget are the new journey's", () => {
    expect(beforeRestart).toMatchObject({ startedOn: createdOn, startTarget: 24 });
    const s = run({ logs: [...firstLogs, makeLog(restartedOn, 5)], today: afterPeriods(2) });
    expect(s.startedOn).toBe(restartedOn);
    expect(s.startTarget).toBe(10);
    expect(s.cumulativeTotal).toBe(5);
    expect(s.journeyPeriods.map((p) => p.range.start)).toEqual([
      restartStart,
      ...periodStarts(nextStart, 3, period),
    ]);
    expect(s.journeyPeriods).toEqual(s.periods.slice(-4));
  });

  it('it can level up and finish again, and waits for a choice again', () => {
    const old = [
      makeDecision('level_up_goal', addDays(completedOn, -1)),
      makeDecision('keep_guarding', completedOn),
    ];
    const again = {
      revisions: [firstRevision, sameGoal],
      logs: [...firstLogs, ...goodFrom(nextStart, length, 30)],
      today: afterPeriods(length),
    };
    const almost = run({
      ...again,
      decisions: [...old, complete, restart],
      today: afterPeriods(length - 1),
    });
    expect(almost).toMatchObject({ finishReached: false, awaitingFinishChoice: false });
    const s = run({ ...again, decisions: [...old, complete, restart] });
    expect(s).toMatchObject({
      levelIndex: 1,
      levelUpCount: 2,
      finishReached: true,
      awaitingFinishChoice: true,
    });
    const finishes = s.periods.filter((p) => p.event === 'finish');
    expect(finishes).toHaveLength(2);
    expect(s.journeyPeriods.filter((p) => p.event === 'finish')).toEqual([finishes[1]]);
    const chosen = [...old, complete, restart, makeDecision('keep_guarding', again.today)];
    expect(run({ ...again, decisions: chosen }).awaitingFinishChoice).toBe(false);
  });

  it('keeps going from the new journey when the goal is edited later', () => {
    const edit = makeRevision({ id: 'rev-3', effectiveFrom: nextStart, finalGoal: 60 });
    const s = run({ revisions: [firstRevision, newGoal, edit], today: nextStart });
    expect(s.ladder).toEqual([12, 24, 36, 48, 60]);
    expect(s).toMatchObject({ levelIndex: 0, startTarget: 10, startedOn: restartedOn });
  });

  it('same-day restart', () => {
    const sameStart = periodRangeFor(completedOn, period, 1).start;
    const logs = [...firstLogs, makeLog(completedOn, 30)];
    const decisions = [
      makeDecision('keep_guarding', completedOn),
      complete,
      makeDecision('restored', completedOn),
    ];
    const s = run({
      revisions: [firstRevision, { ...newGoal, effectiveFrom: sameStart }],
      logs,
      decisions,
      today: completedOn,
    });
    expect(s.current).toMatchObject({ range: { start: sameStart }, total: 30, result: 'warmup' });
    expect(s).toMatchObject({
      levelIndex: 0,
      currentTarget: 10,
      counter: 0,
      finishReached: false,
      awaitingFinishChoice: false,
      startedOn: completedOn,
      startTarget: 10,
      cumulativeTotal: 30, // the restart day counts whole
    });
    expect(s.periods.some((p) => p.result === 'skipped')).toBe(false);
    expect(s.periods).toHaveLength(length + 1);
    expect(s.streak).toEqual({ current: length, best: length });
    expect(s.journeyPeriods).toHaveLength(1);
  });

  it('restart, complete, restart', () => {
    const secondComplete = makeDecision('completed', afterPeriods(1));
    const secondRestart = makeDecision('restored', afterPeriods(3));
    const third = makeRevision({ id: 'rev-3', effectiveFrom: afterPeriods(3), finalGoal: 100 });
    const revisions = [firstRevision, newGoal, third];
    const logs = [...firstLogs, ...goodFrom(nextStart, 1, 10), makeLog(afterPeriods(3), 4)];

    const frozen = run({
      revisions,
      logs,
      decisions: [complete, restart, secondComplete],
      today: afterPeriods(3),
    });
    expect(frozen.current).toBeNull();
    expect(frozen).toMatchObject({ startedOn: restartedOn, startTarget: 10, counter: 1 });
    expect(frozen.periods[frozen.periods.length - 1].range.start).toBe(afterPeriods(1));
    expect(frozen.cumulativeTotal).toBe(10);

    const s = run({
      revisions,
      logs,
      decisions: [complete, restart, secondComplete, secondRestart],
      today: afterPeriods(3),
    });
    expect(s).toMatchObject({
      startedOn: afterPeriods(3),
      startTarget: 20,
      currentTarget: 20,
      levelIndex: 0,
      counter: 0,
      cumulativeTotal: 4,
      streak: { current: length + 1, best: length + 1 },
    });
    expect(s.journeyPeriods).toHaveLength(1);
    expect(s.periods.slice(-5).map((p) => p.result)).toEqual([
      'warmup',
      'good',
      'skipped',
      'skipped',
      'warmup',
    ]);
  });

  it('archived again inside the restart period', () => {
    const archive = makeDecision('archived', restartedOn);
    const logs = [...firstLogs, makeLog(restartedOn, 10)];
    const paused = run({
      habit: { ...habit, status: 'archived' },
      logs,
      decisions: [complete, restart, archive],
      today: afterPeriods(2),
    });
    const journey = (s: typeof paused) => s.journeyPeriods.map((p) => p.result);
    expect(journey(paused)).toEqual(['warmup', 'skipped', 'skipped', 'skipped']);
    expect(paused).toMatchObject({
      startedOn: restartedOn,
      levelIndex: 0,
      counter: 0,
      consecutiveMisses: 0,
      streak: { current: length, best: length },
    });
    // Restored, it carries on the same journey.
    const s = run({
      logs: [...logs, makeLog(afterPeriods(3), 10)],
      decisions: [complete, restart, archive, makeDecision('restored', afterPeriods(2))],
      today: afterPeriods(4),
    });
    const resumed = ['warmup', 'skipped', 'skipped', 'warmup', 'good', 'in_progress'];
    expect(journey(s)).toEqual(resumed);
    expect(s).toMatchObject({
      startedOn: restartedOn,
      startTarget: 10,
      levelIndex: 0,
      counter: 1,
      cumulativeTotal: 20,
      streak: { current: length + 1, best: length + 1 },
    });
  });

  it('completed again inside the restart period', () => {
    const decisions = [complete, restart, makeDecision('completed', restartedOn)];
    const frozenOn = (today: ISODate) =>
      run({
        habit: { ...habit, status: 'completed' },
        logs: [...firstLogs, makeLog(restartedOn, 10), makeLog(nextStart, 10)],
        decisions,
        today,
      });
    const s = frozenOn(restartedOn);
    expect(s).toMatchObject({
      current: null,
      startedOn: restartedOn,
      startTarget: 10,
      levelIndex: 0,
      counter: 0,
      cumulativeTotal: 10,
      finishReached: false,
      awaitingFinishChoice: false,
      levelUpCount: 1,
      streak: { current: length, best: length },
    });
    expect(s.journeyPeriods).toHaveLength(1);
    expect(s.journeyPeriods[0]).toMatchObject({
      range: { start: restartStart },
      total: 10,
      result: 'warmup',
      event: null,
    });
    // Frozen: later days and logs change nothing.
    expect(frozenOn(afterPeriods(3))).toEqual(s);
  });

  it('a miss on each side of the gap resets the streak but not the new counter', () => {
    const missed = periodStarts(createdOn, length + 1, period)[length];
    const afterMiss = addDays(periodRangeFor(missed, period, 1).end, 1);
    const completedLater = makeDecision('completed', afterMiss);
    const restartedLater = makeDecision('restored', nextStart);
    const s = run({
      revisions: [firstRevision, { ...newGoal, effectiveFrom: nextStart }],
      decisions: [completedLater, restartedLater],
      today: afterPeriods(2),
    });
    // Good until `missed`, the gap, a warm-up, one miss, and the open period.
    expect(s.periods.find((p) => p.range.start === missed)?.result).toBe('miss');
    expect(s.journeyPeriods.map((p) => p.result)).toEqual(['warmup', 'miss', 'in_progress']);
    expect(s.streak).toEqual({ current: 0, best: length });
    expect(s).toMatchObject({ consecutiveMisses: 1, levelIndex: 0, counter: 0 });
  });

  it('archive after a restart', () => {
    const logs = [...firstLogs, ...goodFrom(nextStart, 1, 10)];
    const decisions = [
      complete,
      restart,
      makeDecision('archived', afterPeriods(1)),
      makeDecision('restored', afterPeriods(3)),
    ];
    const s = run({ logs, decisions, today: afterPeriods(3) });
    // Resumes where it left off: the archive is a pause, not another journey.
    expect(s).toMatchObject({
      startedOn: restartedOn,
      startTarget: 10,
      levelIndex: 0,
      counter: 1,
      streak: { current: length + 1, best: length + 1 },
    });
    expect(s.current).toMatchObject({ result: 'warmup' });
    expect(s.journeyPeriods.map((p) => p.result)).toEqual([
      'warmup',
      'good',
      'skipped',
      'skipped',
      'warmup',
    ]);
  });
});

describe('evaluate: restart inside the period it was completed in', () => {
  const firstLogs = periodStarts('2026-11-02', 12, 'week').map((d) => makeLog(d, 30));
  const base: EvaluateInput = {
    habit: makeHabit({ period: 'week', createdOn: '2026-11-02' }),
    revisions: [
      makeRevision({ effectiveFrom: '2026-11-02', startTarget: 24 }),
      makeRevision({ id: 'rev-2', effectiveFrom: '2027-01-25', finalGoal: 50 }),
    ],
    logs: [...firstLogs, makeLog('2027-01-25', 30), makeLog('2027-01-28', 5)],
    decisions: [makeDecision('completed', '2027-01-26'), makeDecision('restored', '2027-01-28')],
    today: '2027-01-29',
  };

  it('restart in the week it was completed', () => {
    const s = evaluate(base);
    expect(s.current).toMatchObject({
      range: { start: '2027-01-25' },
      total: 35,
      target: 10,
      result: 'warmup',
    });
    expect(s).toMatchObject({
      levelIndex: 0,
      counter: 0,
      finishReached: false,
      awaitingFinishChoice: false,
      startedOn: '2027-01-28',
      startTarget: 10,
      cumulativeTotal: 5,
      streak: { current: 12, best: 12 },
    });
    expect(s.periods.some((p) => p.result === 'skipped')).toBe(false);
    expect(s.journeyPeriods.map((p) => p.range.start)).toEqual(['2027-01-25']);
  });

  it('two restarts in one week start one journey, from the later one', () => {
    const decisions = [
      ...base.decisions,
      makeDecision('completed', '2027-01-29'),
      makeDecision('restored', '2027-01-30'),
    ];
    const s = evaluate({ ...base, decisions, today: '2027-01-30' });
    expect(s).toMatchObject({ startedOn: '2027-01-30', levelIndex: 0, cumulativeTotal: 0 });
    expect(s.current).toMatchObject({ total: 35, result: 'warmup' });
    expect(s.journeyPeriods).toHaveLength(1);
  });

  it('restart in the first, partial week', () => {
    const s = evaluate({
      ...base,
      habit: makeHabit({ period: 'week', createdOn: '2026-11-04' }),
      // Saving replaces the revision of the same day, which is the creation day here.
      revisions: [makeRevision({ id: 'rev-2', effectiveFrom: '2026-11-04', finalGoal: 50 })],
      logs: [makeLog('2026-11-04', 30), makeLog('2026-11-06', 5)],
      decisions: [makeDecision('completed', '2026-11-05'), makeDecision('restored', '2026-11-06')],
      today: '2026-11-06',
    });
    expect(s.current).toMatchObject({ total: 35, target: 10, result: 'warmup' });
    expect(s).toMatchObject({ startedOn: '2026-11-06', startTarget: 10, cumulativeTotal: 5 });
  });
});

describe('evaluate: restart of a cut-down habit', () => {
  it("starts at the new baseline's first level", () => {
    const s = evaluate({
      habit: makeHabit({ kind: 'cut_down', measure: 'count', createdOn: '2026-11-01' }),
      revisions: [
        makeRevision({ finalGoal: null, startPercent: null, baseline: 5, limit: 0 }),
        makeRevision({
          id: 'rev-2',
          effectiveFrom: '2027-02-01',
          finalGoal: null,
          startPercent: null,
          baseline: 10,
          limit: 0,
        }),
      ],
      logs: [],
      decisions: [makeDecision('completed', '2027-01-20'), makeDecision('restored', '2027-02-01')],
      today: '2027-02-01',
    });
    expect(s.ladder).toEqual([8, 6, 4, 2, 0]);
    expect(s).toMatchObject({
      levelIndex: 0,
      currentTarget: 8,
      startTarget: 8,
      levelUpCount: 4,
      finishReached: false,
    });
    expect(s.current).toMatchObject({ result: 'warmup', remaining: 8 });
  });
});

describe('evaluate: restart of a fixed habit with a final total', () => {
  const until = (effectiveFrom: ISODate, finalTotal: number): Revision =>
    fixedRevision({ id: effectiveFrom, effectiveFrom, target: 100, endless: false, finalTotal });
  const run = (logs: LogEntry[], today: ISODate, extra: Decision[] = []) =>
    evaluate({
      habit: makeHabit({
        kind: 'fixed',
        measure: 'money',
        period: 'month',
        createdOn: '2026-01-01',
      }),
      revisions: [until('2026-01-01', 1000), until('2026-02-01', 300)],
      logs: [makeLog('2026-01-05', 600), makeLog('2026-02-05', 500), ...logs],
      decisions: [
        makeDecision('level_up_goal', '2026-02-08', { newFinalTotal: 1000 }),
        makeDecision('completed', '2026-02-10'),
        makeDecision('restored', '2026-02-20'),
        ...extra,
      ],
      today,
    });

  it('the total counts from the restart day', () => {
    const s = run([makeLog('2026-02-19', 50), makeLog('2026-02-20', 100)], '2026-02-21');
    expect(s).toMatchObject({
      cumulativeTotal: 100,
      finalTotal: 300,
      finishReached: false,
      awaitingFinishChoice: false,
      startedOn: '2026-02-20',
    });
    // The month itself still shows everything logged in it.
    expect(s.current).toMatchObject({ total: 650, result: 'warmup' });
    expect(s.periods.some((p) => p.event === 'finish')).toBe(false);
  });

  it('finds the finish period from the logs since the restart', () => {
    const s = run([makeLog('2026-02-20', 100), makeLog('2026-03-05', 200)], '2026-03-06');
    expect(s.finishReached).toBe(true);
    expect(s.periods.map((p) => p.event)).toEqual([null, null, 'finish']);
  });

  it('finishes again in the restart month even with an old level-up decision that month', () => {
    const logs = [makeLog('2026-02-25', 300)];
    const s = run(logs, '2026-02-25');
    expect(s).toMatchObject({ finishReached: true, awaitingFinishChoice: true });
    expect(s.journeyPeriods.map((p) => p.event)).toEqual(['finish']);
    const chosen = run(logs, '2026-02-25', [makeDecision('level_up_goal', '2026-02-25')]);
    expect(chosen.awaitingFinishChoice).toBe(false);
  });

  it('counts a choice made on the restart day only when it came after the restart', () => {
    const logs = [makeLog('2026-02-20', 300)];
    const choice = makeDecision('level_up_goal', '2026-02-20');
    const waiting = (seq: number) =>
      run(logs, '2026-02-20', [{ ...choice, seq }]).awaitingFinishChoice;
    expect(waiting(0)).toBe(true);
    expect(waiting(Number.MAX_SAFE_INTEGER)).toBe(false);
  });
});

describe('evaluate: a habit that never restarted is unchanged', () => {
  /** Daily summaries, one per day of [from, to], all alike. */
  const days = (from: ISODate, to: ISODate, rest: Omit<PeriodSummary, 'range'>): PeriodSummary[] =>
    Array.from({ length: diffDays(from, to) + 1 }, (_, i) => ({
      range: { start: addDays(from, i), end: addDays(from, i) },
      ...rest,
    }));
  const daily = { target: 6, levelIndex: 0, event: null };
  const logs = dailyLogs('2026-11-01', '2026-11-10', 6);

  // The expected states were printed by the engine as it was before restarts existed.
  const histories: { name: string; history: EvaluateInput; expected: object }[] = [
    {
      name: 'archived and restored',
      history: input({
        logs,
        decisions: [makeDecision('archived', '2026-11-11'), makeDecision('restored', '2026-12-01')],
        today: '2026-12-02',
      }),
      expected: {
        habitId: 'habit-1',
        kind: 'build_up',
        measure: 'minutes',
        period: 'day',
        ladder: [6, 12, 18, 24, 30],
        levelIndex: 0,
        currentTarget: 6,
        startTarget: 6,
        startedOn: '2026-11-01',
        counter: 10,
        counterGoal: 14,
        consecutiveMisses: 0,
        streak: { current: 10, best: 10 },
        periods: [
          ...days('2026-11-01', '2026-11-10', { ...daily, total: 6, result: 'good' }),
          ...days('2026-11-11', '2026-11-30', { ...daily, total: 0, result: 'skipped' }),
          ...days('2026-12-01', '2026-12-01', { ...daily, total: 0, result: 'warmup' }),
          ...days('2026-12-02', '2026-12-02', { ...daily, total: 0, result: 'in_progress' }),
        ],
        current: {
          range: { start: '2026-12-02', end: '2026-12-02' },
          total: 0,
          target: 6,
          result: 'in_progress',
          dayOfPeriod: 1,
          daysInPeriod: 1,
          pace: 6,
          onPace: false,
          remaining: 6,
        },
        lastClosedResult: 'good',
        cumulativeTotal: 60,
        finalTotal: null,
        finishReached: false,
        awaitingFinishChoice: false,
        levelUpCount: 0,
      },
    },
    {
      name: 'completed',
      history: input({
        habit: makeHabit({ status: 'completed' }),
        logs,
        decisions: [makeDecision('completed', '2026-11-11')],
        today: '2026-11-20',
      }),
      expected: {
        habitId: 'habit-1',
        kind: 'build_up',
        measure: 'minutes',
        period: 'day',
        ladder: [6, 12, 18, 24, 30],
        levelIndex: 0,
        currentTarget: 6,
        startTarget: 6,
        startedOn: '2026-11-01',
        counter: 10,
        counterGoal: 14,
        consecutiveMisses: 0,
        streak: { current: 10, best: 10 },
        periods: [
          ...days('2026-11-01', '2026-11-10', { ...daily, total: 6, result: 'good' }),
          ...days('2026-11-11', '2026-11-11', { ...daily, total: 0, result: 'in_progress' }),
        ],
        current: null,
        lastClosedResult: 'good',
        cumulativeTotal: 60,
        finalTotal: null,
        finishReached: false,
        awaitingFinishChoice: false,
        levelUpCount: 0,
      },
    },
    {
      name: 'fixed, finished and leveled up',
      history: {
        habit: fixedWeeklyMoney(),
        revisions: [fixedRevision({ endless: false, finalTotal: 200000 })],
        logs: [makeLog('2026-11-02', 150000), makeLog('2026-11-10', 50000)],
        decisions: [makeDecision('level_up_goal', '2026-11-16', { newFinalTotal: 400000 })],
        today: '2026-11-20',
      },
      expected: {
        habitId: 'habit-1',
        kind: 'fixed',
        measure: 'money',
        period: 'week',
        ladder: [10000],
        levelIndex: 0,
        currentTarget: 10000,
        startTarget: 10000,
        startedOn: '2026-11-02',
        counter: 0,
        counterGoal: 0,
        consecutiveMisses: 0,
        streak: { current: 2, best: 2 },
        periods: [
          {
            range: { start: '2026-11-02', end: '2026-11-08' },
            total: 150000,
            target: 10000,
            result: 'good',
            levelIndex: 0,
            event: null,
          },
          {
            range: { start: '2026-11-09', end: '2026-11-15' },
            total: 50000,
            target: 10000,
            result: 'good',
            levelIndex: 0,
            event: 'finish',
          },
          {
            range: { start: '2026-11-16', end: '2026-11-22' },
            total: 0,
            target: 10000,
            result: 'in_progress',
            levelIndex: 0,
            event: null,
          },
        ],
        current: {
          range: { start: '2026-11-16', end: '2026-11-22' },
          total: 0,
          target: 10000,
          result: 'in_progress',
          dayOfPeriod: 5,
          daysInPeriod: 7,
          pace: 7142.857142857143,
          onPace: false,
          remaining: 10000,
        },
        lastClosedResult: 'good',
        cumulativeTotal: 200000,
        finalTotal: 200000,
        finishReached: true,
        awaitingFinishChoice: false,
        levelUpCount: 0,
      },
    },
  ];

  it.each(histories)('$name: same state', ({ history, expected }) => {
    const { journeyPeriods: _journeyPeriods, ...s } = evaluate(history);
    expect(s).toStrictEqual(expected);
  });

  it.each(histories)('$name: its journey is its whole life', ({ history }) => {
    const s = evaluate(history);
    expect(s.journeyPeriods).toEqual(s.periods);
  });
});

describe('evaluate: week start', () => {
  it('puts Saturday and Sunday in different weeks when weeks start on Sunday', () => {
    const s = evaluate(
      input({
        habit: makeHabit({ kind: 'fixed', measure: 'count', period: 'week', weekStart: 0 }),
        revisions: [fixedRevision({ target: 3 })],
        logs: [makeLog('2026-11-07', 1), makeLog('2026-11-08', 2)],
        today: '2026-11-10',
      }),
    );
    expect(s.periods.map((p) => p.range)).toEqual([
      { start: '2026-11-01', end: '2026-11-07' },
      { start: '2026-11-08', end: '2026-11-14' },
    ]);
    expect(s.periods[0].total).toBe(1);
    expect(s.periods[1].total).toBe(2);
    expect(s.periods[0].result).toBe('miss');
    expect(s.consecutiveMisses).toBe(1);
    expect(s.lastClosedResult).toBe('miss');
  });
});
