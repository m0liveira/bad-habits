import { makeHabit, makeLog } from '../../../test/factories';
import type { Habit, ISODate } from '../types';
import { periodLogs } from '../yesNo';

const datesFor = (habit: Partial<Habit>, dates: ISODate[], date: ISODate) =>
  periodLogs(
    makeHabit(habit),
    dates.map((d) => makeLog(d, 1)),
    date,
  ).map((l) => l.date);

describe('periodLogs', () => {
  it.each([
    ['day', ['2026-11-25', '2026-11-26', '2026-11-27'], ['2026-11-26']],
    [
      'week',
      ['2026-11-22', '2026-11-23', '2026-11-29', '2026-11-30'],
      ['2026-11-23', '2026-11-29'],
    ],
    [
      'month',
      ['2026-10-31', '2026-11-01', '2026-11-30', '2026-12-01'],
      ['2026-11-01', '2026-11-30'],
    ],
  ] as const)("finds the logs of the date's %s", (period, dates, found) => {
    expect(datesFor({ period }, [...dates], '2026-11-26')).toEqual(found);
  });

  it('a week crosses a month end', () => {
    expect(datesFor({ period: 'week', weekStart: 1 }, ['2026-11-30'], '2026-12-02')).toEqual([
      '2026-11-30',
    ]);
  });

  it('follows a Sunday week start', () => {
    const on = (weekStart: 0 | 1) =>
      datesFor({ period: 'week', weekStart }, ['2026-11-29'], '2026-11-30');
    expect(on(0)).toEqual(['2026-11-29']);
    expect(on(1)).toEqual([]);
  });
});
