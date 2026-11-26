import {
  addDays,
  compareISO,
  dayOfWeek,
  daysInRange,
  diffDays,
  enumeratePeriods,
  parseISO,
  periodRangeFor,
} from '../periods';

describe('periods', () => {
  it('parses ISO dates', () => {
    expect(parseISO('2026-11-26')).toEqual({ y: 2026, m: 11, d: 26 });
  });

  it('adds days across month, leap and DST boundaries', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('diffs days (b - a)', () => {
    expect(diffDays('2026-11-01', '2026-11-26')).toBe(25);
    expect(diffDays('2026-11-26', '2026-11-01')).toBe(-25);
  });

  it('computes day of week', () => {
    expect(dayOfWeek('2026-11-26')).toBe(4);
    expect(dayOfWeek('2026-11-22')).toBe(0);
  });

  it('compares ISO dates', () => {
    expect(compareISO('2026-01-01', '2026-01-02')).toBe(-1);
    expect(compareISO('2026-01-02', '2026-01-01')).toBe(1);
    expect(compareISO('2026-01-01', '2026-01-01')).toBe(0);
  });

  it('computes period ranges', () => {
    expect(periodRangeFor('2026-11-26', 'day', 1)).toEqual({
      start: '2026-11-26',
      end: '2026-11-26',
    });
    expect(periodRangeFor('2026-11-26', 'week', 1)).toEqual({
      start: '2026-11-23',
      end: '2026-11-29',
    });
    expect(periodRangeFor('2026-11-26', 'week', 0)).toEqual({
      start: '2026-11-22',
      end: '2026-11-28',
    });
    expect(periodRangeFor('2026-11-22', 'week', 1)).toEqual({
      start: '2026-11-16',
      end: '2026-11-22',
    });
    const feb = periodRangeFor('2028-02-10', 'month', 1);
    expect(feb).toEqual({ start: '2028-02-01', end: '2028-02-29' });
    expect(daysInRange(feb)).toBe(29);
    expect(daysInRange(periodRangeFor('2026-02-10', 'month', 1))).toBe(28);
    expect(periodRangeFor('2026-12-31', 'month', 1)).toEqual({
      start: '2026-12-01',
      end: '2026-12-31',
    });
  });

  it('enumerates periods intersecting a range', () => {
    const weeks = enumeratePeriods('2026-11-26', '2026-12-08', 'week', 1);
    expect(weeks.map((r) => r.start)).toEqual(['2026-11-23', '2026-11-30', '2026-12-07']);
    expect(enumeratePeriods('2026-03-27', '2026-03-31', 'day', 1)).toHaveLength(5);
    expect(enumeratePeriods('2026-11-26', '2027-01-02', 'month', 1).map((r) => r.start)).toEqual([
      '2026-11-01',
      '2026-12-01',
      '2027-01-01',
    ]);
    expect(enumeratePeriods('2026-11-27', '2026-11-26', 'day', 1)).toEqual([]);
  });
});
