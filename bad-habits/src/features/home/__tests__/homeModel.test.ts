import { t } from 'i18next';
import { evaluate } from '@/domain/engine';
import type { Habit, LogEntry, Revision } from '@/domain/types';
import { initI18n } from '@/i18n';
import { makeDecision, makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { quickLogPlan, sectionTrailing, toCardModel } from '../homeModel';

beforeAll(() => initI18n());

const TODAY = '2026-11-26'; // a Thursday

function stateOf(habit: Habit, revision: Partial<Revision>, logs: LogEntry[] = []) {
  const state = evaluate({
    habit,
    revisions: [makeRevision({ habitId: habit.id, ...revision })],
    logs,
    decisions: [],
    today: TODAY,
  });
  return { habit, state };
}

const model = (x: ReturnType<typeof stateOf>) => toCardModel(x.habit, x.state, t, 'EUR');

const read = () =>
  stateOf(makeHabit({ id: 'read', name: 'Read', createdOn: TODAY }), {}, [
    makeLog(TODAY, 6, 'read'),
  ]);

const gym = (logged = 1) =>
  stateOf(
    makeHabit({
      id: 'gym',
      name: 'Gym',
      measure: 'count',
      period: 'week',
      createdOn: '2026-11-23',
    }),
    { finalGoal: 3, startPercent: 100 },
    logged > 0 ? [makeLog('2026-11-24', logged, 'gym')] : [],
  );

const drinks = (logged: number) =>
  stateOf(
    makeHabit({
      id: 'drinks',
      name: 'Drinks',
      kind: 'cut_down',
      measure: 'count',
      createdOn: TODAY,
    }),
    { finalGoal: null, startPercent: null, baseline: 5, limit: 0 },
    [makeLog(TODAY, logged, 'drinks')],
  );

const save = (
  extra: Partial<Revision> = {},
  logs: LogEntry[] = [makeLog('2026-11-02', 5000, 'save')],
) =>
  stateOf(
    makeHabit({
      id: 'save',
      name: 'Save',
      kind: 'fixed',
      measure: 'money',
      period: 'month',
      createdOn: '2026-11-01',
    }),
    { finalGoal: null, startPercent: null, target: 20000, endless: true, ...extra },
    logs,
  );

describe('toCardModel', () => {
  it('shows a met daily minutes habit with its level tag and no pace', () => {
    const m = model(read());
    expect(m).toMatchObject({
      title: 'Read',
      icon: 'book-open',
      glyph: 'plusAmount',
      done: true,
      statusText: '6 / 6 min',
      levelTag: '20% of 30 min',
      finishBanner: false,
    });
    expect(m.bar.pace).toBeUndefined();
  });

  it('shows weekly count progress against pace', () => {
    const m = model(gym());
    expect(m.statusText).toBe('1 / 3 · on pace 2');
    expect(m.bar.tone).toBe('behind');
    expect(m.bar.pace).toBeCloseTo(1.71, 2);
    expect(m.glyph).toBe('plusOne');
    expect(m.a11yLogLabel).toBe('Log 1 for Gym. 1 of 3 this week.');
    expect(m.levelTag).toBe('3 of 3 / wk');
  });

  it('shows cut-down room left, and over when the limit is passed', () => {
    const under = model(drinks(1));
    expect(under.statusText).toBe('1 / max 4 · 3 left');
    expect(under.bar.tone).toBe('onPace');
    expect(under.levelTag).toBe('4 → 0');
    expect(under.bar.pace).toBeUndefined();
    const over = model(drinks(5));
    expect(over.bar.tone).toBe('over');
    expect(over.statusText).toBe('5 / max 4 · 1 over');
  });

  it('shows money with a rounded pace and opens the amount sheet', () => {
    const m = model(save());
    expect(m.statusText).toBe('€50 / €200 · on pace €173');
    expect(m.glyph).toBe('plusAmount');
    expect(m.levelTag).toBe('streak 0');
  });

  it('shows the running total for a fixed habit with a final total', () => {
    const m = model(
      save({ endless: false, finalTotal: 200000 }, [makeLog('2026-11-02', 64000, 'save')]),
    );
    expect(m.levelTag).toBe('€640 of €2,000');
  });

  it('flags a finished habit', () => {
    const m = model(
      save({ endless: false, finalTotal: 20000 }, [makeLog('2026-11-02', 20000, 'save')]),
    );
    expect(m.finishBanner).toBe(true);
  });
});

describe('quickLogPlan', () => {
  it('logs 1 for count and asks for an amount for minutes and money', () => {
    expect(quickLogPlan(gym().habit, gym().state)).toEqual({ kind: 'log', value: 1 });
    const unread = stateOf(makeHabit({ id: 'read', createdOn: TODAY }), {});
    expect(quickLogPlan(unread.habit, unread.state)).toEqual({ kind: 'amount' });
    expect(quickLogPlan(save().habit, save().state)).toEqual({ kind: 'amount' });
  });

  it('still asks for an amount once daily minutes are met, so more can be logged', () => {
    expect(quickLogPlan(read().habit, read().state)).toEqual({ kind: 'amount' });
  });

  it('does nothing for a daily check habit that is already met', () => {
    const floss = makeHabit({ id: 'floss', kind: 'fixed', measure: 'check', createdOn: TODAY });
    const met = stateOf(floss, { finalGoal: null, startPercent: null, target: 1, endless: true }, [
      makeLog(TODAY, 1, 'floss'),
    ]);
    expect(quickLogPlan(met.habit, met.state)).toEqual({ kind: 'none' });
  });
});

describe('sectionTrailing', () => {
  it('summarizes each section', () => {
    expect(sectionTrailing('day', [read().state], t)).toBe('1/1 done');
    expect(sectionTrailing('week', [gym().state], t)).toBe('ends Sun');
    expect(sectionTrailing('month', [save().state], t)).toBe('ends Nov 30');
  });
});

describe('logging rules by habit type', () => {
  const cutMinutes = () =>
    stateOf(makeHabit({ id: 'scroll', kind: 'cut_down', measure: 'minutes', createdOn: TODAY }), {
      finalGoal: null,
      startPercent: null,
      baseline: 60,
      limit: 0,
    });
  const weeklyMinutes = () =>
    stateOf(makeHabit({ id: 'walk', period: 'week', createdOn: '2026-11-23' }), {
      finalGoal: 100,
      startPercent: 100,
    });
  const dailyCheck = () =>
    stateOf(makeHabit({ id: 'floss', kind: 'fixed', measure: 'check', createdOn: TODAY }), {
      finalGoal: null,
      startPercent: null,
      target: 1,
      endless: true,
    });

  it('asks for an amount for cut-down minutes instead of logging the target', () => {
    const x = cutMinutes();
    expect(model(x).glyph).toBe('plusAmount');
    expect(model(x).a11yLogLabel).toMatch(/^Log an amount for/);
    expect(quickLogPlan(x.habit, x.state)).toEqual({ kind: 'amount' });
  });

  it('asks for an amount for minutes outside daily habits', () => {
    const x = weeklyMinutes();
    expect(model(x).glyph).toBe('plusAmount');
    expect(quickLogPlan(x.habit, x.state)).toEqual({ kind: 'amount' });
  });

  it('logs 1 for a daily check habit', () => {
    const x = dailyCheck();
    expect(model(x).glyph).toBe('check');
    expect(quickLogPlan(x.habit, x.state)).toEqual({ kind: 'log', value: 1 });
  });

  it('keeps a daily habit on pace while its day is in progress', () => {
    const x = stateOf(makeHabit({ id: 'read', createdOn: TODAY }), {});
    expect(model(x).bar.tone).toBe('onPace');
  });
});

describe('sectionTrailing for the day section', () => {
  it('leaves out cut-down habits, and shows nothing when only they remain', () => {
    const cut = drinks(1).state;
    expect(sectionTrailing('day', [cut], t)).toBeUndefined();
    expect(sectionTrailing('day', [read().state, cut], t)).toBe('1/1 done');
  });
});

describe('restore day', () => {
  it('treats a met check habit as done on its restore day, so it cannot be logged twice', () => {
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
    expect(quickLogPlan(habit, state)).toEqual({ kind: 'none' });
  });
});
