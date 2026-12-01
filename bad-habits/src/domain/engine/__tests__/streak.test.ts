import {
  cumulativeTotal,
  initialStreak,
  periodsLeft,
  stepStreak,
  type StreakState,
} from '../streak';
import type { PeriodResult } from '../periodResults';
import { makeLog } from '../../../../test/factories';

function run(results: PeriodResult[]): StreakState {
  return results.reduce(stepStreak, initialStreak);
}

describe('stepStreak', () => {
  it('grows on good periods', () => {
    expect(run(['good', 'good', 'good', 'good'])).toMatchObject({ current: 4, best: 4 });
  });

  it('one miss pauses the streak', () => {
    const s = run(['good', 'good', 'good', 'good', 'miss', 'good']);
    expect(s).toEqual({ current: 5, best: 5, consecutiveMisses: 0 });
  });

  it('a miss alone neither grows nor resets', () => {
    expect(run(['good', 'good', 'miss'])).toEqual({ current: 2, best: 2, consecutiveMisses: 1 });
  });

  it('two consecutive misses reset current but keep best', () => {
    expect(run(['good', 'good', 'good', 'good', 'miss', 'miss'])).toEqual({
      current: 0,
      best: 4,
      consecutiveMisses: 2,
    });
  });

  it('further misses keep current at 0', () => {
    expect(run(['good', 'miss', 'miss', 'miss']).current).toBe(0);
  });

  it('in_progress, warmup and skipped leave the state identical', () => {
    const before = run(['good', 'miss']);
    for (const r of ['in_progress', 'warmup', 'skipped'] as const) {
      expect(stepStreak(before, r)).toEqual(before);
    }
  });
});

describe('cumulativeTotal', () => {
  it('sums logs up to and including upTo', () => {
    const logs = [
      makeLog('2026-03-01', 100),
      makeLog('2026-03-02', 200),
      makeLog('2026-03-03', 400),
    ];
    expect(cumulativeTotal(logs, '2026-03-02')).toBe(300);
    expect(cumulativeTotal(logs, '2026-02-28')).toBe(0);
  });

  it('leaves out logs dated before the start date, which itself counts', () => {
    const logs = [
      makeLog('2026-03-01', 100),
      makeLog('2026-03-02', 200),
      makeLog('2026-03-03', 400),
    ];
    expect(cumulativeTotal(logs, '2026-03-03', '2026-03-02')).toBe(600);
    expect(cumulativeTotal(logs, '2026-03-02', '2026-03-02')).toBe(200);
    expect(cumulativeTotal(logs, '2026-03-03', '2026-03-04')).toBe(0);
  });
});

describe('periodsLeft', () => {
  it('rounds up', () => expect(periodsLeft(136000, 10000)).toBe(14));
  it('is 0 when nothing remains', () => {
    expect(periodsLeft(-500, 10000)).toBe(0);
    expect(periodsLeft(0, 10000)).toBe(0);
  });
  it('throws on a non-positive target', () => {
    expect(() => periodsLeft(100, 0)).toThrow(RangeError);
    expect(() => periodsLeft(100, -1)).toThrow(RangeError);
  });
});
