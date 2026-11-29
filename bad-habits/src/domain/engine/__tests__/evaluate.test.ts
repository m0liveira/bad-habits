import {
  dailyLogs,
  makeDecision,
  makeHabit,
  makeLog,
  makeRevision,
} from '../../../../test/factories';
import { evaluate, type EvaluateInput } from '../evaluate';
import { addDays } from '../periods';
import type { Habit, LogEntry, Revision } from '../../types';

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
