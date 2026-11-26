import { makeRevision } from '../../../../test/factories';
import { buildUpLadder, cutDownLadder, ladderFor, roundForMeasure } from '../ladder';

describe('roundForMeasure', () => {
  it('rounds money to the nearest 500 cents', () => {
    expect(roundForMeasure(1430, 'money')).toBe(1500);
  });
  it('keeps positive values at least one rounding unit', () => {
    expect(roundForMeasure(200, 'money')).toBe(500);
    expect(roundForMeasure(0.2, 'count')).toBe(1);
  });
  it('keeps zero at zero', () => {
    expect(roundForMeasure(0, 'money')).toBe(0);
  });
});

describe('buildUpLadder', () => {
  it('builds the spec example', () => {
    expect(buildUpLadder(6, 30, 'minutes')).toEqual([6, 12, 18, 24, 30]);
  });
  it('caps the last step at the final goal', () => {
    expect(buildUpLadder(9, 30, 'minutes')).toEqual([9, 15, 21, 27, 30]);
  });
  it('continues from a higher start', () => {
    expect(buildUpLadder(30, 60, 'minutes')).toEqual([30, 42, 54, 60]);
  });
  it('merges duplicates and applies the minimum', () => {
    expect(buildUpLadder(0.6, 3, 'count')).toEqual([1, 2, 3]);
  });
  it('works for money in cents', () => {
    expect(buildUpLadder(4000, 20000, 'money')).toEqual([4000, 8000, 12000, 16000, 20000]);
  });
});

describe('cutDownLadder', () => {
  it('descends in five steps', () => {
    expect(cutDownLadder(5, 0, 'count')).toEqual([4, 3, 2, 1, 0]);
  });
  it('merges and drops levels equal to the baseline', () => {
    expect(cutDownLadder(2, 0, 'count')).toEqual([1, 0]);
  });
  it('rounds intermediate levels', () => {
    expect(cutDownLadder(10, 4, 'count')).toEqual([9, 8, 6, 5, 4]);
  });
});

describe('ladderFor', () => {
  it('derives build up from start percent', () => {
    const rev = makeRevision({ finalGoal: 30, startPercent: 20 });
    expect(ladderFor('build_up', 'minutes', rev)).toEqual([6, 12, 18, 24, 30]);
  });
  it('supports a 30% start', () => {
    const rev = makeRevision({ finalGoal: 30, startPercent: 30 });
    expect(ladderFor('build_up', 'minutes', rev)).toEqual([9, 15, 21, 27, 30]);
  });
  it('prefers startTarget', () => {
    const rev = makeRevision({ finalGoal: 60, startPercent: 20, startTarget: 30 });
    expect(ladderFor('build_up', 'minutes', rev)).toEqual([30, 42, 54, 60]);
  });
  it('returns the single target for fixed', () => {
    const rev = makeRevision({ target: 10000, finalGoal: null, startPercent: null });
    expect(ladderFor('fixed', 'money', rev)).toEqual([10000]);
  });
  it('builds cut down from baseline and limit', () => {
    const rev = makeRevision({ baseline: 5, limit: 0, finalGoal: null, startPercent: null });
    expect(ladderFor('cut_down', 'count', rev)).toEqual([4, 3, 2, 1, 0]);
  });
});
