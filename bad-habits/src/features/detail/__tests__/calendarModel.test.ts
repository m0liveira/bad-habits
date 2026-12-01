import { evaluate } from '@/domain/engine';
import type { Habit, LogEntry, Revision, Weekday } from '@/domain/types';
import { dailyLogs, makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { buildCalendarMonth } from '../calendarModel';

const TODAY = '2026-11-26';

function build(habit: Habit, revision: Revision, logs: LogEntry[], opts: { month?: number } = {}) {
  const state = evaluate({ habit, revisions: [revision], logs, decisions: [], today: TODAY });
  return buildCalendarMonth({
    year: 2026,
    month: opts.month ?? 11,
    habit,
    state,
    logs,
    today: TODAY,
    weekStart: habit.weekStart,
  });
}

function cellOn(m: ReturnType<typeof build>, date: string) {
  const cell = m.weeks.flatMap((w) => w.cells).find((c) => c.date === date);
  if (!cell) throw new Error(`no cell for ${date}`);
  return cell;
}

describe('buildCalendarMonth, daily habit', () => {
  // Good 5-7, a miss on the 8th, then good 9-19 (the 14th good day levels up), 12 min after.
  const habit = makeHabit({ createdOn: '2026-11-05' });
  const logs = [
    ...dailyLogs('2026-11-05', '2026-11-07', 6),
    ...dailyLogs('2026-11-09', '2026-11-19', 6),
    ...dailyLogs('2026-11-20', '2026-11-25', 12),
  ];
  const month = build(habit, makeRevision(), logs);

  it('starts the first row on the habit week start, with empty cells before the 1st', () => {
    const first = month.weeks[0].cells;
    expect(first).toHaveLength(7);
    expect(first.slice(0, 6).every((c) => c.state === 'empty' && c.date === null)).toBe(true);
    expect(first[6].date).toBe('2026-11-01');
    expect(month.weeks[1].cells[0].date).toBe('2026-11-02');
  });

  it('marks days before creation muted', () => {
    for (const d of ['2026-11-01', '2026-11-04']) expect(cellOn(month, d).state).toBe('muted');
  });

  it('marks hit, miss and level-up days', () => {
    expect(cellOn(month, '2026-11-05').state).toBe('hit');
    expect(cellOn(month, '2026-11-08').state).toBe('miss');
    expect(cellOn(month, '2026-11-18').state).toBe('hit');
    expect(cellOn(month, '2026-11-19').state).toBe('levelUp');
  });

  it('flags today, and makes later days future and not tappable', () => {
    expect(cellOn(month, TODAY).isToday).toBe(true);
    expect(cellOn(month, '2026-11-25').isToday).toBe(false);
    const future = cellOn(month, '2026-11-27');
    expect(future.state).toBe('future');
    expect(future.tappable).toBe(false);
    expect(cellOn(month, '2026-11-08').tappable).toBe(true);
  });

  it('has no row or month result and labels cells with the day number', () => {
    expect(month.weeks.every((w) => w.rowResult === undefined)).toBe(true);
    expect(month.monthResult).toBeUndefined();
    expect(cellOn(month, '2026-11-08').label).toBe('8');
  });

  it('pads the last week with empty cells', () => {
    const last = month.weeks[month.weeks.length - 1].cells;
    expect(last).toHaveLength(7);
    expect(cellOn(month, '2026-11-30').state).toBe('future');
    expect(last[last.length - 1].state).toBe('empty');
  });

  it('marks a month before the habit existed as all muted', () => {
    const october = build(habit, makeRevision(), logs, { month: 10 });
    const real = october.weeks.flatMap((w) => w.cells).filter((c) => c.date !== null);
    expect(real).toHaveLength(31);
    expect(real.every((c) => c.state === 'muted' && !c.tappable)).toBe(true);
  });
});

describe('buildCalendarMonth, weekly and monthly habits', () => {
  const weekly = makeHabit({
    id: 'gym',
    measure: 'count',
    period: 'week',
    createdOn: '2026-11-02',
  });
  const rev = makeRevision({ habitId: 'gym', finalGoal: 3, startPercent: 100 });
  const logs = [
    makeLog('2026-11-03', 1, 'gym'),
    makeLog('2026-11-04', 1, 'gym'),
    makeLog('2026-11-06', 1, 'gym'),
    makeLog('2026-11-10', 1, 'gym'),
  ];

  it('gives each week row its result and dots the days with logs', () => {
    const month = build(weekly, rev, logs);
    expect(month.weeks[0].rowResult).toBeNull();
    expect(month.weeks[1].rowResult).toBe('good');
    expect(month.weeks[2].rowResult).toBe('miss');
    expect(month.weeks[3].rowResult).toBe('miss');
    expect(month.weeks[4].rowResult).toBeNull();
    expect(cellOn(month, '2026-11-03').hasLogs).toBe(true);
    expect(cellOn(month, '2026-11-05').hasLogs).toBe(false);
    expect(cellOn(month, '2026-11-03').state).toBe('plain');
  });

  it('starts the first column on Sunday when the week starts on Sunday', () => {
    const sunday = build({ ...weekly, weekStart: 0 as Weekday }, rev, logs);
    expect(sunday.weeks[0].cells[0].date).toBe('2026-11-01');
  });

  it('gives a monthly habit one month result', () => {
    const monthly = makeHabit({
      id: 'm',
      measure: 'count',
      period: 'month',
      createdOn: '2026-10-01',
    });
    const mrev = makeRevision({ habitId: 'm', finalGoal: 2, startPercent: 100 });
    const october = build(monthly, mrev, [makeLog('2026-10-04', 2, 'm')], { month: 10 });
    expect(october.monthResult).toBe('good');
    expect(october.weeks.every((w) => w.rowResult === undefined)).toBe(true);
    expect(build(monthly, mrev, [], { month: 11 }).monthResult).toBeNull();
  });
});

describe('buildCalendarMonth, yes/no checks', () => {
  const yesNo = (period: 'day' | 'week' | 'month') =>
    makeHabit({ id: 'y', kind: 'fixed', measure: 'check', period, createdOn: '2026-11-02' });
  const rev = makeRevision({
    habitId: 'y',
    finalGoal: 1,
    startPercent: 100,
    target: 1,
    endless: true,
  });
  const checkedDates = (m: ReturnType<typeof build>) =>
    m.weeks
      .flatMap((w) => w.cells)
      .filter((c) => c.checked)
      .map((c) => c.date);

  it.each(['week', 'month'] as const)('checks the logged day of a %sly yes/no habit', (period) => {
    const month = build(yesNo(period), rev, [makeLog('2026-11-03', 1, 'y')]);
    expect(checkedDates(month)).toEqual(['2026-11-03']);
  });

  it('keeps the daily yes/no and weekly count looks', () => {
    expect(checkedDates(build(yesNo('day'), rev, [makeLog('2026-11-03', 1, 'y')]))).toEqual([]);
    const count = makeHabit({ id: 'g', measure: 'count', period: 'week', createdOn: '2026-11-02' });
    const countRev = makeRevision({ habitId: 'g', finalGoal: 3, startPercent: 100 });
    expect(checkedDates(build(count, countRev, [makeLog('2026-11-03', 1, 'g')]))).toEqual([]);
  });
});
