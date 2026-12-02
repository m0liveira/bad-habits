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
  it('caps rounded levels at the final goal', () => {
    expect(buildUpLadder(2.6, 3, 'count')).toEqual([3]);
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
  it('works for money in cents', () => {
    expect(cutDownLadder(20000, 0, 'money')).toEqual([16000, 12000, 8000, 4000, 0]);
  });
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

describe('ladders without a positive step', () => {
  it('build up returns the goal alone instead of looping', () => {
    expect(buildUpLadder(-100, -1, 'count')).toEqual([-1]);
    expect(buildUpLadder(5, 0, 'count')).toEqual([0]);
  });
  it('build up does not loop from an absurdly low start', () => {
    expect(buildUpLadder(-1e12, 10, 'count')).toEqual([0, 2, 4, 6, 8, 10]);
  });
  it('cut down returns the limit alone', () => {
    expect(cutDownLadder(3, 3, 'count')).toEqual([3]);
    expect(cutDownLadder(2, 5, 'count')).toEqual([5]);
  });
});

describe('ladderFor', () => {
  it('rounds the .5 boundary up for a 70% start', () => {
    const rev = makeRevision({ finalGoal: 45, startPercent: 70 });
    expect(ladderFor('build_up', 'count', rev)[0]).toBe(32);
  });
  it('rounds the .5 boundary up for money at a 70% start', () => {
    const rev = makeRevision({ finalGoal: 2500, startPercent: 70 });
    expect(ladderFor('build_up', 'money', rev)[0]).toBe(2000);
  });
  it('falls back to the default start percent', () => {
    const rev = makeRevision({ finalGoal: 30, startPercent: null, startTarget: null });
    expect(ladderFor('build_up', 'minutes', rev)).toEqual([6, 12, 18, 24, 30]);
  });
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
