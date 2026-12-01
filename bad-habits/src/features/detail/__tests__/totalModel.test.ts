import { t } from 'i18next';
import { evaluate } from '@/domain/engine';
import type { Decision, Habit, ISODate, LogEntry, Revision } from '@/domain/types';
import { initI18n } from '@/i18n';
import { makeDecision, makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { totalModel } from '../totalModel';

initI18n();

function model(a: {
  habit?: Partial<Habit>;
  revisions?: Partial<Revision>[];
  logs: LogEntry[];
  decisions?: Decision[];
  today: ISODate;
}) {
  const habit = makeHabit(a.habit);
  const revisions = (a.revisions ?? [{}]).map((r, i) => makeRevision({ id: `rev-${i}`, ...r }));
  const state = evaluate({
    habit,
    revisions,
    logs: a.logs,
    decisions: a.decisions ?? [],
    today: a.today,
  });
  return totalModel({
    habit,
    state,
    revisions,
    logs: a.logs,
    currency: 'EUR',
    t,
    today: a.today,
  });
}

const cut = (habit: Partial<Habit>, revision: Partial<Revision> = {}) => ({
  habit: { kind: 'cut_down' as const, createdOn: '2026-11-20', ...habit },
  revisions: [
    {
      effectiveFrom: '2026-11-20',
      finalGoal: null,
      startPercent: null,
      baseline: 5,
      limit: 0,
      ...revision,
    },
  ],
});

const cigarettes = { measure: 'count' as const, unit: 'cigarettes', unitOne: 'cigarette' };

describe('totalModel: build up and fixed', () => {
  it('sums every log of a build-up or fixed habit, across journeys', () => {
    const logs = [
      makeLog('2026-11-05', 500),
      makeLog('2026-11-10', 400),
      makeLog('2026-11-22', 600),
    ];
    const result = model({ habit: { createdOn: '2026-11-05' }, logs, today: '2026-11-26' });
    expect(result).toEqual({ value: '1,500 min', caption: 'since Nov 5' });

    // Completed on Nov 12 and restarted on Nov 20: the total still covers the first journey.
    const restarted = model({
      habit: { createdOn: '2026-11-05' },
      revisions: [{}, { effectiveFrom: '2026-11-20' }],
      logs,
      decisions: [makeDecision('completed', '2026-11-12'), makeDecision('restored', '2026-11-20')],
      today: '2026-11-26',
    });
    expect(restarted).toEqual({ value: '1,500 min', caption: 'since Nov 5' });
  });

  it('names the year in the caption when it is not this one', () => {
    const result = model({
      habit: { createdOn: '2025-12-30' },
      logs: [makeLog('2025-12-30', 10)],
      today: '2026-01-05',
    });
    expect(result?.caption).toBe('since Dec 30, 2025');
  });

  it('names the year of a week that began last year, and of a habit completed long ago', () => {
    const week = model({
      habit: { createdOn: '2025-12-29', period: 'week' },
      logs: [makeLog('2025-12-30', 10)],
      today: '2026-01-02',
    });
    expect(week?.caption).toBe('since Dec 29, 2025');
    const old = model({
      habit: { createdOn: '2025-03-01' },
      logs: [makeLog('2025-03-02', 10)],
      decisions: [makeDecision('completed', '2025-04-01')],
      today: '2026-11-26',
    });
    expect(old?.caption).toBe('since Mar 1, 2025');
  });

  it('formats money', () => {
    const result = model({
      habit: { measure: 'money', createdOn: '2026-11-05' },
      revisions: [{ finalGoal: 1000 }],
      logs: [makeLog('2026-11-06', 500000)],
      today: '2026-11-26',
    });
    expect(result?.value).toBe('€5,000');
  });

  it('formats a count with its unit, one or many', () => {
    const habit = { measure: 'count' as const, unit: 'pages', unitOne: 'page' };
    expect(model({ habit, logs: [makeLog('2026-11-05', 1)], today: '2026-11-26' })?.value).toBe(
      '1 page',
    );
    expect(
      model({
        habit,
        logs: [makeLog('2026-11-05', 999), makeLog('2026-11-06', 201)],
        today: '2026-11-26',
      })?.value,
    ).toBe('1,200 pages');
  });

  it('counts yes/no in times', () => {
    const habit = { kind: 'fixed' as const, measure: 'check' as const, createdOn: '2026-10-15' };
    const revisions = [{ finalGoal: null, startPercent: null, target: 1, endless: true }];
    const one = model({ habit, revisions, logs: [makeLog('2026-10-15', 1)], today: '2026-11-26' });
    expect(one?.value).toBe('1 time');
    const logs: LogEntry[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(Date.UTC(2026, 9, 15 + i));
      logs.push(makeLog(d.toISOString().slice(0, 10), 1));
    }
    expect(model({ habit, revisions, logs, today: '2026-11-26' })?.value).toBe('42 times');
  });

  it('nothing yet is null', () => {
    expect(model({ logs: [], today: '2026-11-26' })).toBeNull();
  });
});

describe('totalModel: cut down', () => {
  it('what was avoided over closed periods', () => {
    // Baseline 5; Nov 20 logged 2, Nov 21 nothing, Nov 22 logged 7; Nov 23 is today.
    const logs = [makeLog('2026-11-20', 2), makeLog('2026-11-22', 7), makeLog('2026-11-23', 1)];
    const result = model({ ...cut(cigarettes), logs, today: '2026-11-23' });
    // 3 + 5 + 0 = 8
    expect(result).toEqual({
      value: '8 fewer cigarettes',
      caption: 'compared with when you started',
    });
  });

  it('says one in the singular', () => {
    const result = model({
      ...cut(cigarettes),
      logs: [makeLog('2026-11-20', 4)],
      today: '2026-11-21',
    });
    expect(result?.value).toBe('1 fewer cigarette');
  });

  it('says minutes as less and money as not spent', () => {
    const minutes = model({
      ...cut({ measure: 'minutes' }, { baseline: 60, limit: 30 }),
      logs: [],
      today: '2026-11-22',
    });
    expect(minutes?.value).toBe('120 min less');
    const money = model({
      ...cut({ measure: 'money' }, { baseline: 30000, limit: 5000 }),
      logs: [],
      today: '2026-11-23',
    });
    expect(money?.value).toBe('€900 not spent');
  });

  it("today, warm-up and paused periods don't count", () => {
    // Archived on Nov 21, restored on Nov 23: Nov 21 and 22 are paused, Nov 23 is a warm-up.
    const result = model({
      ...cut(cigarettes),
      logs: [
        makeLog('2026-11-20', 2),
        makeLog('2026-11-22', 1),
        makeLog('2026-11-23', 1),
        makeLog('2026-11-24', 4),
        makeLog('2026-11-25', 0 + 1),
      ],
      decisions: [makeDecision('archived', '2026-11-21'), makeDecision('restored', '2026-11-23')],
      today: '2026-11-25',
    });
    // Nov 20: 3, Nov 24: 1. Nov 25 is today.
    expect(result?.value).toBe('4 fewer cigarettes');

    // A weekly habit made mid-week: that first week is a warm-up and adds nothing.
    const weekly = model({
      habit: { ...cigarettes, kind: 'cut_down', period: 'week', createdOn: '2026-11-04' },
      revisions: [
        {
          effectiveFrom: '2026-11-04',
          finalGoal: null,
          startPercent: null,
          baseline: 20,
          limit: 0,
        },
      ],
      logs: [],
      today: '2026-11-10',
    });
    expect(weekly).toBeNull();
  });

  it('uses the baseline in effect then', () => {
    const result = model({
      habit: { ...cigarettes, kind: 'cut_down', createdOn: '2026-11-20' },
      revisions: [
        { effectiveFrom: '2026-11-20', finalGoal: null, startPercent: null, baseline: 5, limit: 0 },
        {
          effectiveFrom: '2026-11-22',
          finalGoal: null,
          startPercent: null,
          baseline: 10,
          limit: 0,
        },
      ],
      logs: [makeLog('2026-11-20', 2), makeLog('2026-11-21', 4), makeLog('2026-11-22', 6)],
      today: '2026-11-24',
    });
    // 3 + 1 under 5, then 4 + 10 under 10 (Nov 22 logged 6, Nov 23 nothing).
    expect(result?.value).toBe('18 fewer cigarettes');
  });

  it('weekly compares whole weeks', () => {
    const result = model({
      habit: { ...cigarettes, kind: 'cut_down', period: 'week', createdOn: '2026-11-02' },
      revisions: [
        {
          effectiveFrom: '2026-11-02',
          finalGoal: null,
          startPercent: null,
          baseline: 20,
          limit: 0,
        },
      ],
      logs: [
        makeLog('2026-11-03', 12),
        makeLog('2026-11-10', 8),
        makeLog('2026-11-12', 4),
        makeLog('2026-11-17', 5),
      ],
      today: '2026-11-17',
    });
    // Weeks of Nov 2 and Nov 9 are closed: 20 - 12 and 20 - 12. The week of Nov 16 is open.
    expect(result?.value).toBe('16 fewer cigarettes');
  });

  describe('a period that is still open never counts', () => {
    // Baseline 20: going over the first target (16) is a miss, but 17 is still under the baseline.
    const twenty = { baseline: 20, limit: 0 };

    it('an open day over its target gives nothing, and counts once closed', () => {
      const logs = [makeLog('2026-11-20', 17)];
      expect(model({ ...cut(cigarettes, twenty), logs, today: '2026-11-20' })).toBeNull();
      const closed = model({ ...cut(cigarettes, twenty), logs, today: '2026-11-21' });
      expect(closed?.value).toBe('3 fewer cigarettes');
    });

    it('an open week over its target gives nothing', () => {
      const result = model({
        habit: { ...cigarettes, kind: 'cut_down', period: 'week', createdOn: '2026-11-02' },
        revisions: [
          { effectiveFrom: '2026-11-02', finalGoal: null, startPercent: null, ...twenty },
        ],
        logs: [makeLog('2026-11-03', 17)],
        today: '2026-11-04',
      });
      expect(result).toBeNull();
    });

    it('a habit completed on such a day gives nothing', () => {
      const result = model({
        ...cut(cigarettes, twenty),
        logs: [makeLog('2026-11-20', 17)],
        decisions: [makeDecision('completed', '2026-11-20')],
        today: '2026-11-25',
      });
      expect(result).toBeNull();
    });
  });

  it('over the starting amount every time is null', () => {
    const result = model({
      ...cut(cigarettes),
      logs: [makeLog('2026-11-20', 6), makeLog('2026-11-21', 9)],
      today: '2026-11-22',
    });
    expect(result).toBeNull();
  });
});
