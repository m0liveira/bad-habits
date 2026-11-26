import {
  counterGoal,
  initialProgress,
  mapLevelOnRevision,
  stepProgress,
  type LevelEvent,
  type ProgressState,
} from '../progression';
import type { PeriodResult } from '../periodResults';
import type { Period } from '../../types';

function run(
  results: PeriodResult[],
  opts: { from?: ProgressState; period?: Period; ladderLength?: number } = {},
) {
  let state = opts.from ?? initialProgress;
  const events: (LevelEvent | null)[] = [];
  for (const r of results) {
    const out = stepProgress(state, r, {
      ladderLength: opts.ladderLength ?? 5,
      period: opts.period ?? 'day',
    });
    state = out.state;
    events.push(out.event);
  }
  return { state, events };
}

const rep = (r: PeriodResult, n: number): PeriodResult[] => Array<PeriodResult>(n).fill(r);
const at = (levelIndex: number, counter = 0): ProgressState => ({
  ...initialProgress,
  levelIndex,
  counter,
});

describe('stepProgress', () => {
  it('levels up after 14 good days', () => {
    const { state, events } = run(rep('good', 14));
    expect(state).toMatchObject({ levelIndex: 1, counter: 0 });
    expect(events[13]).toBe('level_up');
    expect(events.slice(0, 13).every((e) => e === null)).toBe(true);
  });

  it('one miss changes nothing about progress', () => {
    const afterMiss = run([...rep('good', 13), 'miss']);
    expect(afterMiss.state).toMatchObject({ levelIndex: 0, counter: 13 });
    expect(afterMiss.events[13]).toBeNull();
    const { state } = run([...rep('good', 13), 'miss', 'good']);
    expect(state.levelIndex).toBe(1);
  });

  it('resets the counter on the second consecutive miss', () => {
    const { state, events } = run([...rep('good', 5), 'miss', 'miss']);
    expect(state).toMatchObject({ counter: 0, levelIndex: 0 });
    expect(events[6]).toBe('counter_reset');
  });

  it('drops a level on the third consecutive miss', () => {
    const { state, events } = run(rep('miss', 3), { from: at(2) });
    expect(state).toMatchObject({ levelIndex: 1, counter: 0, consecutiveMisses: 0 });
    expect(events[2]).toBe('level_down');
  });

  it('stays at level 0 after three misses and emits no level_down', () => {
    const { state, events } = run(rep('miss', 3), { from: at(0) });
    expect(state.levelIndex).toBe(0);
    expect(events[2]).toBeNull();
  });

  it('drops again after another three misses', () => {
    expect(run(rep('miss', 6), { from: at(3) }).state.levelIndex).toBe(1);
  });

  it('levels up after 4 good weeks and 2 good months', () => {
    expect(run(rep('good', 4), { period: 'week' }).state.levelIndex).toBe(1);
    expect(run(rep('good', 2), { period: 'month' }).state.levelIndex).toBe(1);
  });

  it('finishes once at the final level after 28 good days', () => {
    const base = at(4);
    expect(run(rep('good', 27), { from: base }).state.finishReached).toBe(false);
    const done = run(rep('good', 28), { from: base });
    expect(done.state.finishReached).toBe(true);
    expect(done.events[27]).toBe('finish');
    const more = run(['good'], { from: done.state });
    expect(more.events[0]).toBeNull();
    expect(more.state.finishReached).toBe(true);
    expect(more.state.counter).toBe(29);
  });

  it('keeps finishReached sticky through misses', () => {
    const done = run(rep('good', 28), { from: at(4) }).state;
    expect(run(rep('miss', 3), { from: done }).state.finishReached).toBe(true);
  });

  it.each(['warmup', 'skipped', 'in_progress'] as const)('%s leaves state unchanged', (r) => {
    const from: ProgressState = {
      levelIndex: 2,
      counter: 5,
      consecutiveMisses: 1,
      finishReached: false,
    };
    const out = stepProgress(from, r, { ladderLength: 5, period: 'day' });
    expect(out.state).toEqual(from);
    expect(out.event).toBeNull();
  });
});

describe('stepProgress with a counter kept across a revision', () => {
  it('levels up when the counter already exceeds the new goal', () => {
    const out = stepProgress(at(1, 20), 'good', { ladderLength: 5, period: 'day' });
    expect(out.event).toBe('level_up');
    expect(out.state).toMatchObject({ levelIndex: 2, counter: 0 });
  });

  it('finishes when the counter already exceeds the finish threshold', () => {
    const out = stepProgress(at(4, 30), 'good', { ladderLength: 5, period: 'day' });
    expect(out.event).toBe('finish');
    expect(out.state.finishReached).toBe(true);
  });

  it('does not finish a second time after a counter reset', () => {
    const done = run(rep('good', 28), { from: at(4) }).state;
    const again = run([...rep('miss', 2), ...rep('good', 28)], { from: done });
    expect(again.events.filter((e) => e === 'finish')).toHaveLength(0);
    expect(again.state).toMatchObject({ counter: 28, finishReached: true });
  });

  it('level_down clears a non-zero counter', () => {
    const from: ProgressState = {
      ...initialProgress,
      levelIndex: 2,
      counter: 5,
      consecutiveMisses: 2,
    };
    const out = stepProgress(from, 'miss', { ladderLength: 5, period: 'day' });
    expect(out.event).toBe('level_down');
    expect(out.state).toMatchObject({ levelIndex: 1, counter: 0, consecutiveMisses: 0 });
  });
});

describe('counterGoal', () => {
  it('uses level-up threshold below the last level and finish threshold at it', () => {
    expect(counterGoal(0, 5, 'day')).toBe(14);
    expect(counterGoal(3, 5, 'week')).toBe(4);
    expect(counterGoal(4, 5, 'day')).toBe(28);
    expect(counterGoal(1, 2, 'month')).toBe(4);
  });
});

describe('mapLevelOnRevision', () => {
  it('maps build up to the highest level not above the previous target', () => {
    expect(mapLevelOnRevision(18, [6, 12, 18, 24, 30], 'build_up')).toBe(2);
    expect(mapLevelOnRevision(24, [4, 8, 12, 16, 20], 'build_up')).toBe(4);
    expect(mapLevelOnRevision(3, [6, 12], 'build_up')).toBe(0);
  });
  it('maps cut down to the hardest level not harder than before', () => {
    expect(mapLevelOnRevision(3, [8, 6, 4, 2, 0], 'cut_down')).toBe(2);
    expect(mapLevelOnRevision(9, [8, 6, 4, 2, 0], 'cut_down')).toBe(0);
  });
  it('maps fixed to 0', () => {
    expect(mapLevelOnRevision(5, [5], 'fixed')).toBe(0);
  });
});
