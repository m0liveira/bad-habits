import { dailyLogs, makeDecision, makeHabit, makeLog, makeRevision } from '../../../test/factories';
import { evaluate } from '../engine/evaluate';
import { addDays } from '../engine/periods';
import { buildRecap, recapYears, type RecapHabitInput } from '../recap';
import type { Decision, DecisionType, Habit, ISODate, LogEntry, Revision } from '../types';

interface Spec {
  habit: Partial<Habit> & { id: string };
  logs?: LogEntry[];
  decisions?: [DecisionType, ISODate][];
  revision?: Partial<Revision>;
}

function revisionFor(habit: Habit): Partial<Revision> {
  switch (habit.kind) {
    case 'build_up':
      return { finalGoal: 30, startPercent: 20 };
    case 'cut_down':
      return { finalGoal: null, startPercent: null, baseline: 5, limit: 2 };
    case 'fixed':
      return { finalGoal: null, startPercent: null, target: 1, endless: true };
  }
}

/** One habit input, with its state from the real engine for `today`. */
function habitInput(spec: Spec, today: ISODate): RecapHabitInput {
  const habit = makeHabit({ createdOn: '2026-01-01', ...spec.habit });
  const revision = makeRevision({
    habitId: habit.id,
    effectiveFrom: habit.createdOn,
    ...revisionFor(habit),
    ...spec.revision,
  });
  const logs = (spec.logs ?? []).map((l) => ({ ...l, habitId: habit.id }));
  const decisions: Decision[] = (spec.decisions ?? []).map(([type, at]) => ({
    ...makeDecision(type, at),
    habitId: habit.id,
  }));
  const state = evaluate({ habit, revisions: [revision], logs, decisions, today });
  return { habit, logs, decisions, state };
}

const inputs = (specs: Spec[], today: ISODate): RecapHabitInput[] =>
  specs.map((s) => habitInput(s, today));

/** Logs `value` on each `g` of the pattern, one character per day from `from`. */
function patternLogs(from: ISODate, pattern: string, value = 30): LogEntry[] {
  return [...pattern].flatMap((c, i) => (c === 'g' ? [makeLog(addDays(from, i), value)] : []));
}

const read = (logs: LogEntry[], habit: Partial<Habit> = {}): Spec => ({
  habit: { id: 'read', name: 'Read', ...habit },
  logs,
});

const AFTER_2026 = '2027-01-05';

describe('buildRecap', () => {
  it('counts days shown up only on build-up and fixed habits', () => {
    const habits = inputs(
      [
        read(dailyLogs('2026-03-01', '2026-03-20', 10)),
        {
          habit: { id: 'coffee', name: 'Coffee', kind: 'cut_down', measure: 'count', sortOrder: 1 },
          logs: dailyLogs('2026-01-01', '2026-12-31', 1),
        },
      ],
      AFTER_2026,
    );
    const recap = buildRecap(habits, 2026, AFTER_2026);
    expect(recap?.daysShownUp).toBe(20);
  });

  it('returns null under 14 days shown up', () => {
    const thirteen = inputs([read(dailyLogs('2026-03-01', '2026-03-13', 10))], AFTER_2026);
    expect(buildRecap(thirteen, 2026, AFTER_2026)).toBeNull();
    const fourteen = inputs([read(dailyLogs('2026-03-01', '2026-03-14', 10))], AFTER_2026);
    expect(buildRecap(fourteen, 2026, AFTER_2026)?.daysShownUp).toBe(14);
  });

  it('is not available for the current year before Dec 26', () => {
    const spec = read(dailyLogs('2026-12-01', '2026-12-20', 10), { createdOn: '2026-11-26' });
    expect(buildRecap(inputs([spec], '2026-12-25'), 2026, '2026-12-25')).toBeNull();
    const recap = buildRecap(inputs([spec], '2026-12-26'), 2026, '2026-12-26');
    expect(recap?.through).toBe('2026-12-26');
    expect(recap?.year).toBe(2026);
    expect(buildRecap(inputs([spec], '2026-12-26'), 2027, '2026-12-26')).toBeNull();
  });

  it('a preview ignores the opening date and the 14-day minimum', () => {
    const spec = read(dailyLogs('2026-11-26', '2026-11-30', 10), { createdOn: '2026-11-26' });
    const habits = inputs([spec], '2026-11-30');
    expect(buildRecap(habits, 2026, '2026-11-30')).toBeNull();
    const preview = buildRecap(habits, 2026, '2026-11-30', { preview: true });
    expect(preview?.daysShownUp).toBe(5);
    expect(preview?.through).toBe('2026-11-30');
    expect(buildRecap(habits, 2027, '2026-11-30', { preview: true })).toBeNull();
  });

  it('a preview with no days shown up has no recap', () => {
    const habits = inputs([read([], { createdOn: '2026-11-26' })], '2026-11-30');
    expect(buildRecap(habits, 2026, '2026-11-30', { preview: true })).toBeNull();
  });

  it('reads since the first habit in its first year', () => {
    const today = '2028-01-05';
    const habits = inputs(
      [
        read(
          [
            ...dailyLogs('2026-12-01', '2026-12-20', 10),
            ...dailyLogs('2027-02-01', '2027-02-20', 10),
          ],
          { createdOn: '2026-11-26' },
        ),
      ],
      today,
    );
    expect(buildRecap(habits, 2026, today)?.since).toBe('2026-11-26');
    expect(buildRecap(habits, 2026, today)?.through).toBe('2026-12-31');
    expect(buildRecap(habits, 2027, today)?.since).toBeNull();
  });

  it('ranks the top 3 by days, then entries, then sort order', () => {
    const twice = (from: ISODate, to: ISODate): LogEntry[] => [
      ...dailyLogs(from, to, 10),
      ...dailyLogs(from, addDays(from, 4), 5),
    ];
    const habits = inputs(
      [
        {
          habit: { id: 'a', name: 'A', sortOrder: 0 },
          logs: dailyLogs('2026-03-01', '2026-03-15', 10),
        },
        {
          habit: { id: 'b', name: 'B', sortOrder: 1 },
          logs: dailyLogs('2026-03-01', '2026-03-20', 10),
        },
        { habit: { id: 'c', name: 'C', sortOrder: 2 }, logs: twice('2026-03-01', '2026-03-20') },
        {
          habit: { id: 'd', name: 'D', sortOrder: 3 },
          logs: dailyLogs('2026-04-01', '2026-04-20', 10),
        },
      ],
      AFTER_2026,
    );
    const top = buildRecap(habits, 2026, AFTER_2026)?.top ?? [];
    expect(top.map((t) => t.habitId)).toEqual(['c', 'b', 'd']);
    expect(top[0]).toEqual({
      habitId: 'c',
      name: 'C',
      icon: 'book-open',
      measure: 'minutes',
      unit: null,
      unitOne: null,
      daysShownUp: 20,
      entries: 25,
      total: 225,
    });
  });

  it('carries the singular unit into the top habits and the growth', () => {
    const count = { measure: 'count', unit: 'glasses', unitOne: 'glass' } as const;
    const recap = buildRecap(
      inputs([read(dailyLogs('2026-03-01', '2026-06-20', 30), count)], AFTER_2026),
      2026,
      AFTER_2026,
    );
    expect(recap?.top[0]).toMatchObject({ unit: 'glasses', unitOne: 'glass' });
    expect(recap?.growth).toMatchObject({ unit: 'glasses', unitOne: 'glass' });
  });

  it('never lists a cut-down habit in the top 3 or entries', () => {
    const habits = inputs(
      [
        read(dailyLogs('2026-03-01', '2026-03-20', 10)),
        {
          habit: { id: 'coffee', name: 'Coffee', kind: 'cut_down', measure: 'count', sortOrder: 1 },
          logs: dailyLogs('2026-01-01', '2026-10-31', 1),
        },
      ],
      AFTER_2026,
    );
    const recap = buildRecap(habits, 2026, AFTER_2026);
    expect(recap?.top.map((t) => t.habitId)).toEqual(['read']);
    expect(recap?.entries).toBe(20);
  });

  it('totals check habits as days done', () => {
    const habits = inputs(
      [
        {
          habit: { id: 'walk', name: 'Walk', kind: 'fixed', measure: 'check' },
          logs: dailyLogs('2026-05-01', '2026-05-15', 1),
        },
      ],
      AFTER_2026,
    );
    expect(buildRecap(habits, 2026, AFTER_2026)?.top[0].total).toBe(15);
  });

  it('puts a week crossing New Year in the year it ends', () => {
    // 2026-11-30 and 2026-12-28 are Mondays; the week Dec 28 – Jan 3 ends in 2027.
    const today = '2028-01-05';
    const habits = inputs(
      [
        {
          habit: {
            id: 'gym',
            name: 'Gym',
            kind: 'fixed',
            measure: 'count',
            period: 'week',
            weekStart: 1,
            createdOn: '2026-11-30',
          },
          revision: { target: 3 },
          logs: dailyLogs('2026-11-30', '2027-01-17', 1),
        },
      ],
      today,
    );
    expect(buildRecap(habits, 2026, today)?.bestStreak).toEqual({
      habitId: 'gym',
      name: 'Gym',
      length: 4,
      period: 'week',
    });
    expect(buildRecap(habits, 2027, today)?.bestStreak?.length).toBe(3);
  });

  it('leaves out the period still in progress', () => {
    const today = '2026-12-27';
    // Good Dec 1–25, a miss on Dec 26, then a log today that would make a comeback.
    const habits = inputs(
      [
        read([...dailyLogs('2026-12-01', '2026-12-25', 30), makeLog(today, 30)], {
          createdOn: '2026-12-01',
        }),
      ],
      today,
    );
    const recap = buildRecap(habits, 2026, today);
    expect(recap?.daysShownUp).toBe(26);
    expect(recap?.bestStreak?.length).toBe(25);
    expect(recap?.comebacks).toBe(0);
    expect(recap?.levelUps).toBe(1);
  });

  it('pauses the best streak on one miss like Detail', () => {
    const habits = inputs(
      [read(patternLogs('2026-06-01', 'gggggmgggmmgggmmggg'), { createdOn: '2026-06-01' })],
      AFTER_2026,
    );
    const recap = buildRecap(habits, 2026, AFTER_2026);
    expect(recap?.bestStreak?.length).toBe(8);
    expect(recap?.comebacks).toBe(3);
  });

  it('counts a comeback across a skipped period', () => {
    // Miss Jun 15, archived Jun 16 (skipped), restored Jun 17 (warmup), good Jun 18.
    const habits = inputs(
      [
        {
          ...read(
            [
              ...dailyLogs('2026-06-01', '2026-06-14', 30),
              ...dailyLogs('2026-06-18', '2026-06-20', 30),
            ],
            { createdOn: '2026-06-01' },
          ),
          decisions: [
            ['archived', '2026-06-16'],
            ['restored', '2026-06-17'],
          ],
        },
      ],
      AFTER_2026,
    );
    expect(buildRecap(habits, 2026, AFTER_2026)?.comebacks).toBe(1);
  });

  it('counts completed decisions in the year', () => {
    const today = '2027-01-10';
    const done = (at: ISODate): Spec => ({
      ...read(dailyLogs('2026-03-01', '2026-03-20', 10)),
      decisions: [['completed', at]],
    });
    expect(buildRecap(inputs([done('2026-12-01')], today), 2026, today)?.completed).toBe(1);
    expect(buildRecap(inputs([done('2027-01-02')], today), 2026, today)?.completed).toBe(0);
  });

  it('picks the habit that climbed the most levels as growth', () => {
    const habits = inputs(
      [
        // 43 good days: level-ups on days 14, 28 and 42 (6 → 12 → 18 → 24).
        read(dailyLogs('2026-11-19', '2026-12-31', 30), { createdOn: '2026-11-19' }),
        // 22 good days with no coffee: one level-up (4 → 3).
        {
          habit: {
            id: 'coffee',
            name: 'Coffee',
            kind: 'cut_down',
            measure: 'count',
            createdOn: '2026-12-10',
            sortOrder: 1,
          },
        },
      ],
      AFTER_2026,
    );
    const recap = buildRecap(habits, 2026, AFTER_2026);
    expect(recap?.levelUps).toBe(4);
    expect(recap?.growth).toEqual({
      habitId: 'read',
      name: 'Read',
      kind: 'build_up',
      measure: 'minutes',
      unit: null,
      unitOne: null,
      period: 'day',
      levels: 3,
      from: 6,
      to: 24,
    });
  });

  it('ends growth on the level reached in the last period', () => {
    // 14 good days Dec 18–31: the level-up lands on Dec 31, the last year period.
    const habits = inputs(
      [read(dailyLogs('2026-12-18', '2026-12-31', 30), { createdOn: '2026-12-18' })],
      AFTER_2026,
    );
    const growth = buildRecap(habits, 2026, AFTER_2026)?.growth;
    expect(growth?.levels).toBe(1);
    expect(growth?.from).toBe(6);
    expect(growth?.to).toBe(12);
    // Completed on Jan 1: the completion period still starts on the level reached.
    const completed = inputs(
      [
        {
          ...read(dailyLogs('2026-12-18', '2026-12-31', 30), { createdOn: '2026-12-18' }),
          decisions: [['completed', '2027-01-01']],
        },
      ],
      AFTER_2026,
    );
    expect(buildRecap(completed, 2026, AFTER_2026)?.growth?.to).toBe(12);
  });

  it('has no growth card without level-ups', () => {
    const habits = inputs(
      [
        {
          habit: { id: 'walk', name: 'Walk', kind: 'fixed', measure: 'check' },
          logs: dailyLogs('2026-05-01', '2026-05-30', 1),
        },
      ],
      AFTER_2026,
    );
    const recap = buildRecap(habits, 2026, AFTER_2026);
    expect(recap?.levelUps).toBe(0);
    expect(recap?.growth).toBeNull();
  });

  it('never gives the best streak to a cut-down habit', () => {
    // Coffee stays within its limit all year: a 365-day run that must not count as an achievement.
    const coffee: Spec = {
      habit: { id: 'coffee', name: 'Coffee', kind: 'cut_down', measure: 'count', sortOrder: 1 },
    };
    const habits = inputs(
      [read(dailyLogs('2026-03-01', '2026-03-20', 30), { createdOn: '2026-03-01' }), coffee],
      AFTER_2026,
    );
    expect(buildRecap(habits, 2026, AFTER_2026)?.bestStreak).toMatchObject({
      habitId: 'read',
      length: 20,
    });
    // Shown up on 20 days but never met the goal: no build-up streak, and coffee does not fill in.
    const noRun = inputs(
      [read(dailyLogs('2026-03-01', '2026-03-20', 1), { createdOn: '2026-03-01' }), coffee],
      AFTER_2026,
    );
    const recap = buildRecap(noRun, 2026, AFTER_2026);
    expect(recap).not.toBeNull();
    expect(recap?.bestStreak).toBeNull();
  });

  it('gives cut-down habits the within-limit days', () => {
    const habits = inputs(
      [
        read(dailyLogs('2026-03-01', '2026-03-20', 10)),
        {
          // Within the limit Jan 1 – Oct 7 (280 days), over it from Oct 8.
          habit: { id: 'coffee', name: 'Coffee', kind: 'cut_down', measure: 'count', sortOrder: 1 },
          logs: dailyLogs('2026-10-08', '2026-12-31', 10),
        },
      ],
      AFTER_2026,
    );
    expect(buildRecap(habits, 2026, AFTER_2026)?.withinLimit).toEqual({
      days: 280,
      names: ['Coffee'],
    });
    const noCutDown = inputs([read(dailyLogs('2026-03-01', '2026-03-20', 10))], AFTER_2026);
    expect(buildRecap(noCutDown, 2026, AFTER_2026)?.withinLimit).toBeNull();
  });

  it('picks the strongest month, earlier on a tie', () => {
    const habits = inputs(
      [
        read([
          ...dailyLogs('2026-03-01', '2026-03-10', 10),
          ...dailyLogs('2026-05-01', '2026-05-10', 10),
          ...dailyLogs('2026-11-01', '2026-11-08', 10),
        ]),
      ],
      AFTER_2026,
    );
    expect(buildRecap(habits, 2026, AFTER_2026)?.strongestMonth).toEqual({ month: 3, days: 10 });
  });

  it('compares with the previous year only when it has a recap', () => {
    const withLast = (lastYear: LogEntry[]): RecapHabitInput[] =>
      inputs(
        [
          read([...lastYear, ...dailyLogs('2026-03-01', '2026-03-20', 10)], {
            createdOn: '2025-01-01',
          }),
        ],
        AFTER_2026,
      );
    // 30 good days in March 2025: level-ups on Mar 14 and Mar 28.
    const thirty = buildRecap(
      withLast(dailyLogs('2025-03-01', '2025-03-30', 30)),
      2026,
      AFTER_2026,
    );
    expect(thirty?.previous).toEqual({ daysShownUp: 30, entries: 30, levelUps: 2 });
    const five = buildRecap(withLast(dailyLogs('2025-03-01', '2025-03-05', 30)), 2026, AFTER_2026);
    expect(five?.previous).toBeNull();
  });

  it('a past year is stable whatever today is', () => {
    const specs: Spec[] = [
      read(
        [
          ...dailyLogs('2026-11-19', '2026-12-31', 30),
          ...dailyLogs('2027-01-01', '2027-03-01', 30),
        ],
        {
          createdOn: '2026-11-19',
        },
      ),
      {
        habit: { id: 'coffee', name: 'Coffee', kind: 'cut_down', measure: 'count', sortOrder: 1 },
        logs: dailyLogs('2026-12-20', '2027-02-01', 10),
      },
    ];
    const early = buildRecap(inputs(specs, '2027-01-05'), 2026, '2027-01-05');
    expect(early).not.toBeNull();
    expect(buildRecap(inputs(specs, '2027-07-01'), 2026, '2027-07-01')).toEqual(early);
  });

  it('ignores habits created after the year', () => {
    const today = '2027-04-01';
    const base = [read(dailyLogs('2026-03-01', '2026-03-20', 10))];
    const later: Spec = {
      habit: { id: 'run', name: 'Run', createdOn: '2027-03-01', sortOrder: 1 },
      logs: dailyLogs('2027-03-01', '2027-03-31', 30),
    };
    expect(buildRecap(inputs([...base, later], today), 2026, today)).toEqual(
      buildRecap(inputs(base, today), 2026, today),
    );
  });
});

describe('recapYears', () => {
  it('lists recap years newest first', () => {
    const today = '2027-12-28';
    const habits = inputs(
      [
        read([
          ...dailyLogs('2026-03-01', '2026-03-20', 10),
          ...dailyLogs('2027-03-01', '2027-03-20', 10),
        ]),
        { habit: { id: 'old', name: 'Old', createdOn: '2025-06-01', sortOrder: 1 } },
      ],
      today,
    );
    expect(recapYears(habits, today)).toEqual([2027, 2026]);
    expect(recapYears(habits, '2027-12-25')).toEqual([2026]);
    expect(recapYears([], today)).toEqual([]);
  });
});
