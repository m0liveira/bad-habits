import { makeDecision as dec, makeHabit, makeLog as log } from '../../../../test/factories';
import { periodRangeFor } from '../periods';
import {
  classifyPeriod,
  decisionsSinceRestart,
  judgePeriod,
  statusWindows,
  sumLogs,
} from '../periodResults';

describe('sumLogs', () => {
  it('sums only logs within the inclusive range', () => {
    const logs = [
      log('2026-11-22', 9),
      log('2026-11-23', 1),
      log('2026-11-29', 2),
      log('2026-11-30', 9),
    ];
    expect(sumLogs(logs, { start: '2026-11-23', end: '2026-11-29' })).toBe(3);
  });
});

describe('judgePeriod', () => {
  it('judges build_up', () => {
    expect(judgePeriod({ kind: 'build_up', total: 6, target: 6, closed: true })).toBe('good');
    expect(judgePeriod({ kind: 'build_up', total: 5, target: 6, closed: true })).toBe('miss');
    expect(judgePeriod({ kind: 'build_up', total: 3, target: 6, closed: false })).toBe(
      'in_progress',
    );
    expect(judgePeriod({ kind: 'fixed', total: 6, target: 6, closed: false })).toBe('good');
  });
  it('judges cut_down', () => {
    expect(judgePeriod({ kind: 'cut_down', total: 4, target: 4, closed: true })).toBe('good');
    expect(judgePeriod({ kind: 'cut_down', total: 5, target: 4, closed: false })).toBe('miss');
    expect(judgePeriod({ kind: 'cut_down', total: 0, target: 4, closed: true })).toBe('good');
    expect(judgePeriod({ kind: 'cut_down', total: 4, target: 4, closed: false })).toBe(
      'in_progress',
    );
    expect(judgePeriod({ kind: 'cut_down', total: 2, target: 4, closed: false })).toBe(
      'in_progress',
    );
  });
});

describe('classifyPeriod', () => {
  const today = '2026-12-31';
  const none = statusWindows([]);
  it('warms up the partial first period of a weekly habit', () => {
    const habit = makeHabit({ period: 'week', createdOn: '2026-11-26' });
    const week = periodRangeFor('2026-11-26', 'week', 1);
    expect(classifyPeriod({ range: week, habit, windows: none, today })).toBe('warmup');
    const next = periodRangeFor('2026-12-03', 'week', 1);
    expect(classifyPeriod({ range: next, habit, windows: none, today })).toBe('normal');
  });
  it('treats a daily habit creation day as normal', () => {
    const habit = makeHabit({ period: 'day', createdOn: '2026-11-26' });
    const day = periodRangeFor('2026-11-26', 'day', 1);
    expect(classifyPeriod({ range: day, habit, windows: none, today })).toBe('normal');
  });
  it('skips archived periods and warms up the restore day', () => {
    const windows = statusWindows([dec('archived', '2026-11-10'), dec('restored', '2026-11-20')]);
    const habit = makeHabit({ period: 'day' });
    const c = (d: string) =>
      classifyPeriod({ range: periodRangeFor(d, 'day', 1), habit, windows, today });
    expect(c('2026-11-15')).toBe('skipped');
    expect(c('2026-11-19')).toBe('skipped');
    expect(c('2026-11-20')).toBe('warmup');
    expect(c('2026-11-21')).toBe('normal');
    const weekly = makeHabit({ period: 'week' });
    expect(
      classifyPeriod({
        range: periodRangeFor('2026-11-10', 'week', 1),
        habit: weekly,
        windows,
        today,
      }),
    ).toBe('skipped');
  });
  it('skips a weekly period straddling an unrestored archive start', () => {
    const windows = statusWindows([dec('archived', '2026-11-26')]);
    const range = periodRangeFor('2026-11-24', 'week', 1);
    expect(classifyPeriod({ range, habit: makeHabit({ period: 'week' }), windows, today })).toBe(
      'skipped',
    );
  });
  it('lets skipped win over warmup when a period is both', () => {
    const windows = statusWindows([dec('archived', '2026-11-26')]);
    const habit = makeHabit({ period: 'week', createdOn: '2026-11-25' });
    const range = periodRangeFor('2026-11-24', 'week', 1);
    expect(classifyPeriod({ range, habit, windows, today })).toBe('skipped');
  });
  it('warms up a weekly period starting on the restore date when the archive ended in an earlier week', () => {
    const windows = statusWindows([dec('archived', '2026-11-03'), dec('restored', '2026-11-09')]);
    const range = periodRangeFor('2026-11-12', 'week', 1);
    expect(classifyPeriod({ range, habit: makeHabit({ period: 'week' }), windows, today })).toBe(
      'warmup',
    );
  });
  it('ignores a same-day archive and restore', () => {
    const windows = statusWindows([dec('archived', '2026-11-12'), dec('restored', '2026-11-12')]);
    expect(windows.archived).toEqual([]);
    const range = periodRangeFor('2026-11-12', 'week', 1);
    expect(classifyPeriod({ range, habit: makeHabit({ period: 'week' }), windows, today })).toBe(
      'warmup',
    );
  });
  it('skips everything after an unrestored archive', () => {
    const windows = statusWindows([dec('archived', '2026-11-10')]);
    const range = periodRangeFor('2027-01-01', 'day', 1);
    expect(classifyPeriod({ range, habit: makeHabit(), windows, today })).toBe('skipped');
  });
});

describe('statusWindows', () => {
  it('keeps a re-archive made on the same day as a restore, in insertion order', () => {
    // Archive Mon, restore Tue, archive again Tue, restore Fri.
    const windows = statusWindows([
      dec('archived', '2026-11-16'),
      dec('restored', '2026-11-17'),
      dec('archived', '2026-11-17'),
      dec('restored', '2026-11-20'),
    ]);
    expect(windows.archived).toEqual([
      { from: '2026-11-16', to: '2026-11-17' },
      { from: '2026-11-17', to: '2026-11-20' },
    ]);
    const kindOn = (date: string) =>
      classifyPeriod({
        range: periodRangeFor(date, 'day', 1),
        habit: makeHabit(),
        windows,
        today: '2026-12-31',
      });
    expect(kindOn('2026-11-18')).toBe('skipped');
    expect(kindOn('2026-11-19')).toBe('skipped');
    expect(kindOn('2026-11-20')).toBe('warmup');
  });
  it('falls back to archived before restored when same-day decisions share a seq', () => {
    const windows = statusWindows([
      { ...dec('restored', '2026-11-12'), seq: 1 },
      { ...dec('archived', '2026-11-12'), seq: 1 },
    ]);
    expect(windows.archived).toEqual([]);
    expect(windows.restoredOn).toEqual(['2026-11-12']);
  });
  it('reads completedOn and open archive windows', () => {
    expect(statusWindows([dec('completed', '2026-12-01')]).completedOn).toBe('2026-12-01');
    expect(statusWindows([dec('archived', '2026-11-10')]).archived).toEqual([
      { from: '2026-11-10', to: null },
    ]);
    expect(statusWindows([dec('level_up_goal', '2026-11-10')])).toEqual({
      archived: [],
      completedOn: null,
      restoredOn: [],
      restartedOn: [],
    });
  });
  it('pairs multiple unsorted archive/restore cycles', () => {
    const w = statusWindows([
      dec('restored', '2026-11-20'),
      dec('archived', '2026-12-01'),
      dec('archived', '2026-11-10'),
      dec('restored', '2026-12-05'),
    ]);
    expect(w.archived).toEqual([
      { from: '2026-11-10', to: '2026-11-20' },
      { from: '2026-12-01', to: '2026-12-05' },
    ]);
    expect(w.restoredOn).toEqual(['2026-11-20', '2026-12-05']);
  });
});

describe('statusWindows: restarts', () => {
  it('a restore after a completion is a restart', () => {
    const w = statusWindows([dec('completed', '2026-11-10'), dec('restored', '2026-11-20')]);
    expect(w).toEqual({
      archived: [{ from: '2026-11-10', to: '2026-11-20' }],
      completedOn: null,
      restoredOn: ['2026-11-20'],
      restartedOn: ['2026-11-20'],
    });
  });

  it('same-day completion and restart leaves no gap', () => {
    const w = statusWindows([dec('completed', '2026-11-10'), dec('restored', '2026-11-10')]);
    expect(w.archived).toEqual([]);
    expect(w.completedOn).toBeNull();
    expect(w.restartedOn).toEqual(['2026-11-10']);
  });

  it('same-day decisions replay by seq, whatever their order in the list', () => {
    const completed = { ...dec('completed', '2026-11-10'), seq: 4 };
    const restored = { ...dec('restored', '2026-11-10'), seq: 3 };
    // Restored first, so the completion still stands.
    const standing = statusWindows([completed, restored]);
    expect(standing.completedOn).toBe('2026-11-10');
    expect(standing.restartedOn).toEqual([]);
    expect(statusWindows([{ ...restored, seq: 5 }, completed]).restartedOn).toEqual(['2026-11-10']);
  });

  it('never reads a restart out of same-day decisions that share a seq', () => {
    const w = statusWindows([
      { ...dec('completed', '2026-11-12'), seq: 1 },
      { ...dec('restored', '2026-11-12'), seq: 1 },
      { ...dec('archived', '2026-11-12'), seq: 1 },
    ]);
    expect(w.completedOn).toBe('2026-11-12');
    expect(w.archived).toEqual([]);
    expect(w.restartedOn).toEqual([]);
  });

  it('completed, restarted, completed again', () => {
    const w = statusWindows([
      dec('completed', '2026-11-10'),
      dec('restored', '2026-11-20'),
      dec('completed', '2026-12-05'),
    ]);
    expect(w.completedOn).toBe('2026-12-05');
    expect(w.archived).toEqual([{ from: '2026-11-10', to: '2026-11-20' }]);
    expect(w.restartedOn).toEqual(['2026-11-20']);
  });

  it('two restarts', () => {
    const w = statusWindows([
      dec('completed', '2026-11-10'),
      dec('restored', '2026-11-20'),
      dec('completed', '2026-12-05'),
      dec('restored', '2026-12-15'),
    ]);
    expect(w.completedOn).toBeNull();
    expect(w.archived).toEqual([
      { from: '2026-11-10', to: '2026-11-20' },
      { from: '2026-12-05', to: '2026-12-15' },
    ]);
    expect(w.restartedOn).toEqual(['2026-11-20', '2026-12-15']);
  });

  it('an archive restored after a restart is not a restart', () => {
    const w = statusWindows([
      dec('completed', '2026-11-10'),
      dec('restored', '2026-11-20'),
      dec('archived', '2026-12-01'),
      dec('restored', '2026-12-08'),
    ]);
    expect(w.archived).toEqual([
      { from: '2026-11-10', to: '2026-11-20' },
      { from: '2026-12-01', to: '2026-12-08' },
    ]);
    expect(w.restoredOn).toEqual(['2026-11-20', '2026-12-08']);
    expect(w.restartedOn).toEqual(['2026-11-20']);
  });

  it('a plain archive and restore has no restart', () => {
    const w = statusWindows([dec('archived', '2026-11-10'), dec('restored', '2026-11-20')]);
    expect(w.restartedOn).toEqual([]);
    expect(w.archived).toEqual([{ from: '2026-11-10', to: '2026-11-20' }]);
  });

  it('joins an archive that overlaps the completed stretch into one gap', () => {
    const gap = [{ from: '2026-11-10', to: '2026-11-20' }];
    const archivedLater = statusWindows([
      dec('completed', '2026-11-10'),
      dec('archived', '2026-11-12'),
      dec('restored', '2026-11-20'),
    ]);
    expect(archivedLater.archived).toEqual(gap);
    expect(archivedLater.restartedOn).toEqual(['2026-11-20']);
    const archivedFirst = statusWindows([
      dec('archived', '2026-11-10'),
      dec('completed', '2026-11-12'),
      dec('restored', '2026-11-20'),
    ]);
    expect(archivedFirst.archived).toEqual(gap);
    expect(archivedFirst.completedOn).toBeNull();
  });
});

describe('classifyPeriod: restarts', () => {
  const windows = statusWindows([dec('completed', '2026-11-10'), dec('restored', '2026-11-19')]);
  const weekly = makeHabit({ period: 'week' });
  const kindOn = (date: string, habit = weekly, w = windows) =>
    classifyPeriod({
      range: periodRangeFor(date, habit.period, 1),
      habit,
      windows: w,
      today: '2026-12-31',
    });

  it('skips the completed stretch and warms up the period holding the restart', () => {
    expect(kindOn('2026-11-08')).toBe('normal');
    expect(kindOn('2026-11-10')).toBe('skipped');
    // This week holds the end of the gap and the restart.
    expect(kindOn('2026-11-19')).toBe('warmup');
    expect(kindOn('2026-11-23')).toBe('normal');
  });

  it('warms up a period holding both the completion and the restart', () => {
    const w = statusWindows([dec('completed', '2026-11-17'), dec('restored', '2026-11-19')]);
    expect(kindOn('2026-11-17', weekly, w)).toBe('warmup');
    expect(kindOn('2026-11-17', makeHabit({ period: 'month' }), w)).toBe('warmup');
  });
});

describe('decisionsSinceRestart', () => {
  it('keeps every decision of a habit that never restarted', () => {
    const decisions = [dec('archived', '2026-11-10'), dec('restored', '2026-11-20')];
    expect(decisionsSinceRestart(decisions)).toEqual(decisions);
  });

  it('keeps only what came after the latest restart, by date and then seq', () => {
    const before = dec('level_up_goal', '2026-11-20');
    const completed = dec('completed', '2026-11-20');
    const restarted = dec('restored', '2026-11-20');
    const after = dec('keep_guarding', '2026-11-20');
    const later = dec('level_up_goal', '2026-12-01');
    expect(decisionsSinceRestart([later, after, restarted, completed, before])).toEqual([
      after,
      later,
    ]);
  });
});
