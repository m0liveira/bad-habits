import { t } from 'i18next';
import { evaluate } from '@/domain/engine';
import type { Habit, LogEntry, Period, Revision } from '@/domain/types';
import { initI18n } from '@/i18n';
import {
  dailyLogs,
  makeDecision,
  makeHabit,
  makeLog,
  makeRevision,
} from '../../../../test/factories';
import { quickLogPlan, toCardModel } from '../homeModel';

beforeAll(() => initI18n());

const TODAY = '2026-11-26'; // a Thursday
const THIS_WEEK = '2026-11-24'; // Tuesday of the week that started Monday Nov 23
const EARLIER = '2026-11-02';

function stateOf(habit: Habit, overrides: Partial<Revision>, logs: LogEntry[] = []) {
  const revision = makeRevision({ habitId: habit.id, ...overrides });
  const state = evaluate({ habit, revisions: [revision], logs, decisions: [], today: TODAY });
  return { habit, revision, state };
}

type Fixture = ReturnType<typeof stateOf>;

const model = (x: Fixture) => toCardModel(x.habit, x.state, x.revision, t, 'EUR');

/** Daily minutes build-up: 6 min now, 30 min final. */
const read = (o: { logs?: number[] } = {}) =>
  stateOf(
    makeHabit({ id: 'read', name: 'Read', createdOn: TODAY }),
    {},
    (o.logs ?? []).map((v) => makeLog(TODAY, v, 'read')),
  );

/** Weekly count build-up. */
const gym = (
  o: {
    unit?: string | null;
    unitOne?: string | null;
    target?: number;
    final?: number;
    logs?: number[];
  } = {},
) =>
  stateOf(
    makeHabit({
      id: 'gym',
      name: 'Gym',
      measure: 'count',
      period: 'week',
      unit: o.unit ?? null,
      unitOne: o.unitOne ?? null,
      createdOn: '2026-11-23',
    }),
    { finalGoal: o.final ?? 3, startTarget: o.target ?? 3, startPercent: null },
    (o.logs ?? []).map((v) => makeLog(THIS_WEEK, v, 'gym')),
  );

/** Daily count cut-down; `currentMax` is the level the ladder starts at, checked here. */
const drinks = (o: {
  unit?: string | null;
  baseline: number;
  limit: number;
  currentMax: number;
  logs?: number[];
}) => {
  const x = stateOf(
    makeHabit({
      id: 'drinks',
      name: 'Drinks',
      kind: 'cut_down',
      measure: 'count',
      unit: o.unit ?? null,
      createdOn: TODAY,
    }),
    { finalGoal: null, startPercent: null, baseline: o.baseline, limit: o.limit },
    (o.logs ?? []).map((v) => makeLog(TODAY, v, 'drinks')),
  );
  expect(x.state.currentTarget).toBe(o.currentMax);
  return x;
};

/** Fixed money: `week` is logged in the open period, the rest of `total` earlier. */
const save = (
  o: {
    target?: number;
    finalTotal?: number;
    week?: number;
    total?: number;
    endless?: boolean;
    period?: Period;
  } = {},
) => {
  const week = o.week ?? 0;
  const earlier = (o.total ?? week) - week;
  const logs = [
    ...(week > 0 ? [makeLog(THIS_WEEK, week, 'save')] : []),
    ...(earlier > 0 ? [makeLog(EARLIER, earlier, 'save')] : []),
  ];
  return stateOf(
    makeHabit({
      id: 'save',
      name: 'Save',
      kind: 'fixed',
      measure: 'money',
      period: o.period ?? 'week',
      createdOn: '2026-11-01',
    }),
    {
      finalGoal: null,
      startPercent: null,
      target: o.target ?? 20000,
      finalTotal: o.finalTotal ?? null,
      endless: o.endless ?? o.finalTotal === undefined,
    },
    logs,
  );
};

/** Daily yes/no habit done on each of the six days before today (a 6-day streak). */
const floss = (o: { done: boolean }) =>
  stateOf(
    makeHabit({
      id: 'floss',
      name: 'Floss',
      kind: 'fixed',
      measure: 'check',
      createdOn: '2026-11-15',
    }),
    { finalGoal: null, startPercent: null, target: 1, endless: true },
    [
      ...dailyLogs('2026-11-20', '2026-11-25', 1, 'floss'),
      ...(o.done ? [makeLog(TODAY, 1, 'floss')] : []),
    ],
  );

/** Yes/no habit of any period, marked today (or not). */
const run = (o: { period: Period; done: boolean; target?: number; marks?: number }) =>
  stateOf(
    makeHabit({
      id: 'run',
      name: 'Run',
      kind: 'fixed',
      measure: 'check',
      period: o.period,
      createdOn: '2026-11-01',
    }),
    { finalGoal: null, startPercent: null, target: o.target ?? 1, endless: true },
    Array.from({ length: o.done ? (o.marks ?? 1) : 0 }, () => makeLog(TODAY, 1, 'run')),
  );

describe('toCardModel', () => {
  it('describes a met daily minutes habit', () => {
    expect(model(read({ logs: [10] }))).toMatchObject({
      title: 'Read',
      icon: 'book-open',
      glyph: 'plus',
      done: true,
      met: true,
      progressText: '10 / 6 min',
      leftText: 'done today',
      goalText: '33% of 30 min',
      finishBanner: false,
    });
  });

  it('says how many minutes are left today', () => {
    expect(model(read({ logs: [2] }))).toMatchObject({
      met: false,
      progressText: '2 / 6 min',
      leftText: '4 min left today',
      goalText: '7% of 30 min',
    });
  });

  it('describes weekly count progress with its unit', () => {
    expect(model(gym({ unit: 'sessions', target: 2, final: 3, logs: [1] }))).toMatchObject({
      progressText: '1 / 2 sessions',
      leftText: '1 more this week',
      goalText: '33% of 3 sessions / wk',
    });
  });

  it('names the unit by the number beside it', () => {
    const one = model(gym({ unit: 'sessions', target: 1, final: 1 }));
    expect(one.progressText).toBe('0 / 1 session');
    expect(one.goalText).toBe('0% of 1 session / wk');
    expect(one.a11yLogLabel).toContain('0 of 1 session this week');
    expect(model(gym({ unit: 'sessions', target: 3, logs: [1] })).progressText).toBe(
      '1 / 3 sessions',
    );
    const glass = gym({ unit: 'glasses', unitOne: 'glass', target: 1, final: 1, logs: [1] });
    expect(model(glass).progressText).toBe('1 / 1 glass');
    expect(model(glass).goalText).toBe('100% of 1 glass / wk');
    expect(model(glass).a11yLogLabel).toContain('1 of 1 glass this week');
  });

  it('names a limit of one in the singular', () => {
    const wine = stateOf(
      makeHabit({
        id: 'wine',
        kind: 'cut_down',
        measure: 'count',
        unit: 'glasses',
        unitOne: 'glass',
        createdOn: TODAY,
      }),
      { finalGoal: null, startPercent: null, baseline: 2, limit: 1 },
    );
    expect(model(wine).progressText).toBe('0 / 1 max glass');
    expect(model(wine).goalText).toMatch(/toward 1 glass$/);
  });

  it('describes cut-down room and journey percent', () => {
    expect(
      model(drinks({ unit: 'drinks', baseline: 5, limit: 0, currentMax: 4, logs: [2] })),
    ).toMatchObject({
      progressText: '2 / 4 max drinks',
      leftText: '2 left today',
      goalText: '20% toward 0 drinks',
      met: false,
    });
    expect(
      model(drinks({ unit: 'drinks', baseline: 5, limit: 0, currentMax: 4, logs: [5] })).leftText,
    ).toBe('1 over');
  });

  it('says what room is left in a weekly cut-down, never "more"', () => {
    const weekly = (logged: number) =>
      stateOf(
        makeHabit({
          id: 'sweets',
          kind: 'cut_down',
          measure: 'count',
          period: 'week',
          createdOn: '2026-11-23',
        }),
        { finalGoal: null, startPercent: null, baseline: 5, limit: 0 },
        [makeLog(THIS_WEEK, logged, 'sweets')],
      );
    expect(model(weekly(2)).leftText).toBe('2 left this week');
    expect(model(weekly(5)).leftText).toBe('1 over');
  });

  it('shows a short streak on weekly cards', () => {
    const x = stateOf(
      makeHabit({
        id: 'stretch',
        kind: 'fixed',
        measure: 'count',
        period: 'week',
        createdOn: '2026-11-09',
      }),
      { finalGoal: null, startPercent: null, target: 1, endless: true },
      [makeLog('2026-11-10', 1, 'stretch'), makeLog('2026-11-17', 1, 'stretch')],
    );
    expect(model(x).goalText).toBe('streak 2 wk');
  });

  it('never marks a cut-down habit met, even with nothing logged', () => {
    const m = model(drinks({ baseline: 5, limit: 0, currentMax: 4 }));
    expect(m).toMatchObject({ met: false, done: false, progressText: '0 / 4 max' });
  });

  it('describes fixed money with and without a final total', () => {
    expect(
      model(save({ target: 10000, finalTotal: 200000, week: 4000, total: 64000 })),
    ).toMatchObject({
      progressText: '€40 / €100',
      leftText: '€60 more this week',
      goalText: '32% of €2,000',
    });
    expect(model(save({ endless: true })).goalText).toMatch(/^streak /);
  });

  it('says what is left this month', () => {
    expect(model(save({ target: 10000, period: 'month', week: 4000 })).leftText).toBe(
      '€60 more this month',
    );
  });

  it('describes a yes/no habit', () => {
    expect(model(floss({ done: true }))).toMatchObject({
      glyph: 'check',
      progressText: 'Completed',
      leftText: '',
      goalText: 'streak 6 days',
    });
    expect(model(floss({ done: false })).progressText).toBe('Working on it');
  });

  it('shows a count without a unit as plain numbers', () => {
    expect(model(gym({ unit: null, target: 2, logs: [1] })).progressText).toBe('1 / 2');
  });

  it('shows the real share of the goal past 100%', () => {
    expect(model(read({ logs: [60] })).goalText).toBe('200% of 30 min');
    expect(model(read({ logs: [600] })).goalText).toBe('2000% of 30 min');
    expect(model(read()).goalText).toMatch(/^0% of/);
    expect(model(gym({ final: 3, target: 3, logs: [6] })).goalText).toMatch(/^200% of/);
    expect(model(save({ target: 10000, finalTotal: 20000, total: 30000 })).goalText).toMatch(
      /^150% of/,
    );
  });

  it('cut-down progress stays between 0 and 100%', () => {
    // The state sits at level 4, but the revision's limit is 4.5: (5 - 4) / (5 - 4.5) is 200%
    // uncapped.
    const x = drinks({ baseline: 5, limit: 0, currentMax: 4 });
    const m = model({ ...x, revision: { ...x.revision, limit: 4.5 } });
    expect(m.goalText).toBe('100% toward 4.5');
  });

  it("leaves the bar's numbers untouched past the goal", () => {
    const m = model(read({ logs: [60] }));
    expect(m.bar.value).toBe(60);
    expect(m.bar.max).toBe(6);
    expect(m.bar.pace).toBeUndefined();
  });

  it('never shows NaN for a degenerate cut-down', () => {
    expect(model(drinks({ baseline: 4, limit: 4, currentMax: 4 })).goalText).toBe('100% toward 4');
  });

  it('keeps the pace tick and tone on weekly cards only', () => {
    const m = model(gym({ logs: [1] }));
    expect(m.bar.tone).toBe('behind');
    expect(m.bar.pace).toBeCloseTo(1.71, 2);
    expect(m.a11yLogLabel).toBe('Log 1 for Gym. 1 of 3 this week.');
    expect(model(read({ logs: [6] })).bar.pace).toBeUndefined();
  });

  it('flags a finished habit', () => {
    const m = model(save({ endless: false, finalTotal: 20000, total: 20000 }));
    expect(m.finishBanner).toBe(true);
  });
});

describe('canHold', () => {
  it('only count habits can be held', () => {
    const fixedRevision = { finalGoal: null, startPercent: null, target: 3, endless: true };
    const cutRevision = { finalGoal: null, startPercent: null, baseline: 5, limit: 0 };
    const count = (habit: Partial<Habit>, revision: Partial<Revision>) =>
      model(stateOf(makeHabit({ createdOn: TODAY, measure: 'count', ...habit }), revision));
    expect(model(gym()).canHold).toBe(true);
    expect(count({ kind: 'cut_down' }, cutRevision).canHold).toBe(true);
    expect(count({ kind: 'fixed' }, fixedRevision).canHold).toBe(true);
    expect(model(read()).canHold).toBe(false);
    expect(model(save()).canHold).toBe(false);
    expect(count({ kind: 'fixed', measure: 'check' }, fixedRevision).canHold).toBe(false);
  });
});

describe('quickLogPlan', () => {
  it('logs 1 for count and asks for an amount for minutes and money', () => {
    const g = gym({ logs: [1] });
    expect(quickLogPlan(g.habit, g.state)).toEqual({ kind: 'log', value: 1 });
    const unread = read();
    expect(quickLogPlan(unread.habit, unread.state)).toEqual({ kind: 'amount' });
    const s = save();
    expect(quickLogPlan(s.habit, s.state)).toEqual({ kind: 'amount' });
  });

  it('still asks for an amount once daily minutes are met, so more can be logged', () => {
    const r = read({ logs: [6] });
    expect(quickLogPlan(r.habit, r.state)).toEqual({ kind: 'amount' });
  });

  it.each(['day', 'week', 'month'] as const)('undoes a met yes/no habit (%s)', (period) => {
    const open = run({ period, done: false });
    expect(quickLogPlan(open.habit, open.state)).toEqual({ kind: 'log', value: 1 });
    const met = run({ period, done: true });
    expect(quickLogPlan(met.habit, met.state)).toEqual({ kind: 'undo' });
  });

  it('keeps marking an old yes/no habit with a higher target until it is met', () => {
    const old = (marks: number) => run({ period: 'week', done: true, target: 2, marks });
    expect(quickLogPlan(old(1).habit, old(1).state)).toEqual({ kind: 'log', value: 1 });
    expect(quickLogPlan(old(2).habit, old(2).state)).toEqual({ kind: 'undo' });
  });
});

describe('yes/no cards', () => {
  it.each(['week', 'month'] as const)('a yes/no card never falls behind (%s)', (period) => {
    const open = run({ period, done: false });
    // Late in the period with nothing marked: any other habit would be behind here.
    expect(open.state.current?.onPace).toBe(false);
    expect(model(open).bar.pace).toBeUndefined();
    expect(model(open).bar.tone).toBe('onPace');
    expect(model(open).leftText).toBe('');
    const done = model(run({ period, done: true }));
    expect(done.glyph).toBe('check');
    expect(done.bar.pace).toBeUndefined();
    expect(done.progressText).toBe('Completed');
    expect(done.leftText).toBe('');
  });

  it('names the action for screen readers', () => {
    const label = (period: Period, done: boolean) => model(run({ period, done })).a11yLogLabel;
    expect(label('week', false)).toBe('Mark Run done this week.');
    expect(label('week', true)).toBe('Undo Run for this week.');
    expect(label('month', false)).toBe('Mark Run done this month.');
    expect(label('month', true)).toBe('Undo Run for this month.');
    expect(model(floss({ done: false })).a11yLogLabel).toBe('Mark Floss done today.');
    expect(model(floss({ done: true })).a11yLogLabel).toBe('Undo Floss for today.');
  });
});

describe('logging rules by habit type', () => {
  const cutMinutes = () =>
    stateOf(makeHabit({ id: 'scroll', kind: 'cut_down', measure: 'minutes', createdOn: TODAY }), {
      finalGoal: null,
      startPercent: null,
      baseline: 60,
      limit: 30,
    });
  const weeklyMinutes = () =>
    stateOf(makeHabit({ id: 'walk', period: 'week', createdOn: '2026-11-23' }), {
      finalGoal: 100,
      startPercent: 100,
    });

  it('asks for an amount for cut-down minutes instead of logging the target', () => {
    const x = cutMinutes();
    expect(model(x).glyph).toBe('plus');
    expect(model(x).a11yLogLabel).toMatch(/^Log an amount for/);
    expect(model(x).progressText).toBe('0 / max 54 min');
    expect(model(x).leftText).toBe('54 min left today');
    expect(quickLogPlan(x.habit, x.state)).toEqual({ kind: 'amount' });
  });

  it('asks for an amount for minutes outside daily habits', () => {
    const x = weeklyMinutes();
    expect(model(x).glyph).toBe('plus');
    expect(model(x).goalText).toBe('0% of 100 min / wk');
    expect(quickLogPlan(x.habit, x.state)).toEqual({ kind: 'amount' });
  });

  it('logs 1 for a daily check habit', () => {
    const x = floss({ done: false });
    expect(model(x).glyph).toBe('check');
    expect(quickLogPlan(x.habit, x.state)).toEqual({ kind: 'log', value: 1 });
  });

  it('keeps a daily habit on pace while its day is in progress', () => {
    expect(model(read()).bar.tone).toBe('onPace');
  });
});

describe('restore day', () => {
  it('undoes a met yes/no habit on its restore day, so it cannot be logged twice', () => {
    const habit = makeHabit({
      id: 'walk',
      kind: 'fixed',
      measure: 'check',
      createdOn: '2026-11-01',
    });
    const state = evaluate({
      habit,
      revisions: [
        makeRevision({
          habitId: 'walk',
          finalGoal: null,
          startPercent: null,
          target: 1,
          endless: true,
        }),
      ],
      logs: [makeLog(TODAY, 1, 'walk')],
      decisions: [
        { ...makeDecision('archived', '2026-11-20'), habitId: 'walk' },
        { ...makeDecision('restored', TODAY), habitId: 'walk' },
      ],
      today: TODAY,
    });
    expect(state.current?.result).toBe('warmup');
    expect(quickLogPlan(habit, state)).toEqual({ kind: 'undo' });
  });
});

describe('restarted habit', () => {
  it("an until habit's percentage counts from the restart", () => {
    const habit = makeHabit({
      id: 'save',
      kind: 'fixed',
      measure: 'money',
      period: 'week',
      createdOn: '2026-09-28',
    });
    const first = makeRevision({
      habitId: 'save',
      effectiveFrom: '2026-09-28',
      finalGoal: null,
      startPercent: null,
      target: 10000,
      finalTotal: 200000,
    });
    const again = { ...first, id: 'rev-2', effectiveFrom: '2026-11-09', finalTotal: 100000 };
    const state = evaluate({
      habit,
      revisions: [first, again],
      logs: [makeLog('2026-10-05', 200000, 'save'), makeLog('2026-11-17', 25000, 'save')],
      decisions: [makeDecision('completed', '2026-10-12'), makeDecision('restored', '2026-11-11')],
      today: TODAY,
    });
    expect(toCardModel(habit, state, again, t, 'EUR')).toMatchObject({
      goalText: '25% of €1,000',
      finishBanner: false,
    });
  });
});

describe('units in the log button label', () => {
  it('names the unit for a count habit that has one', () => {
    expect(model(gym({ unit: 'sessions', target: 2, logs: [1] })).a11yLogLabel).toBe(
      'Log 1 for Gym. 1 of 2 sessions this week.',
    );
  });
});

describe('units in the goal line', () => {
  it("names a count habit's unit in its final-goal percent", () => {
    expect(model(gym({ unit: 'sessions', target: 2, final: 3, logs: [1] })).goalText).toBe(
      '33% of 3 sessions / wk',
    );
  });

  it('keeps a count habit without a unit as a bare number', () => {
    expect(model(gym({ unit: null, target: 2, final: 3, logs: [1] })).goalText).toBe(
      '33% of 3 / wk',
    );
  });
});
