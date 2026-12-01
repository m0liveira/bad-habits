import type { Habit, LogEntry, Revision } from '@/domain/types';
import { createAppStore } from '@/state/store';
import { makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { deletedEntries, holdDeleted, restorable, restoreEntries } from '../restoreEntries';

/** A store holding one habit; `now` can move on while the test runs. */
function setup(
  habit: Partial<Habit>,
  revision: Partial<Revision>,
  logs: LogEntry[],
  clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) }, // Thursday
) {
  const repo = createFakeRepository();
  repo.createHabit(makeHabit(habit), makeRevision(revision), null);
  for (const l of logs) repo.addLog(l);
  const store = createAppStore(repo, clock);
  store.getState().init();
  return {
    store,
    logs: () => store.getState().bundles['habit-1'].logs,
    /** Deletes the entries together, as one undo does, and reports them. */
    remove: (...entries: LogEntry[]) => {
      for (const e of entries) store.getState().deleteLog('habit-1', e.id);
      return deletedEntries(store, entries);
    },
  };
}

const dailyCheck: Partial<Habit> = { kind: 'fixed', measure: 'check' };
const weeklyCheck: Partial<Habit> = { ...dailyCheck, period: 'week' };
const target = (n: number): Partial<Revision> => ({
  finalGoal: null,
  startPercent: null,
  target: n,
  endless: true,
});

describe('restoreEntries', () => {
  it('puts back every mark of an old yes/no habit with a higher target', () => {
    const marks = [makeLog('2026-11-26', 1), makeLog('2026-11-26', 1), makeLog('2026-11-26', 1)];
    const x = setup(dailyCheck, target(3), marks);
    restoreEntries(x.store, x.remove(...marks));
    expect(x.logs()).toEqual(marks);
  });

  it('puts back one of two marks next to the one that was kept', () => {
    const [a, b] = [makeLog('2026-11-26', 1), makeLog('2026-11-26', 1)];
    const x = setup(dailyCheck, target(1), [a, b]);
    restoreEntries(x.store, x.remove(a));
    expect(x.logs()).toEqual(expect.arrayContaining([a, b]));
    expect(x.logs()).toHaveLength(2);
  });

  it('skips a yes/no entry whose period holds a new mark, not those of other periods', () => {
    const taken = makeLog('2026-11-24', 1);
    const free = makeLog('2026-11-17', 1);
    const x = setup(weeklyCheck, target(1), [free, taken]);
    const deleted = x.remove(taken, free);
    const again = x.store.getState().logEntry('habit-1', 1);
    restoreEntries(x.store, deleted);
    expect(x.logs()).toEqual([free, again]);
  });

  it('a weekly entry still goes back to its own week after midnight into a new one', () => {
    let now = new Date(2026, 10, 29, 23, 59); // Sunday
    const tuesday = makeLog('2026-11-24', 1);
    const x = setup(weeklyCheck, target(1), [tuesday], { now: () => now });
    const deleted = x.remove(tuesday);
    now = new Date(2026, 10, 30, 0, 1); // Monday: a new week, already marked
    const monday = x.store.getState().logEntry('habit-1', 1);
    restoreEntries(x.store, deleted);
    expect(x.logs()).toEqual([tuesday, monday]);
  });

  it('adds back an entry of another measure next to new ones of its period', () => {
    const entry = makeLog('2026-11-26', 9);
    const x = setup({}, {}, [entry]);
    const deleted = x.remove(entry);
    x.store.getState().logEntry('habit-1', 5);
    restoreEntries(x.store, deleted);
    expect(x.logs()).toHaveLength(2);
  });

  it('adds an entry once when pressed twice', () => {
    const entry = makeLog('2026-11-26', 9);
    const x = setup({}, {}, [entry]);
    const deleted = x.remove(entry);
    restoreEntries(x.store, deleted);
    restoreEntries(x.store, deleted);
    expect(x.logs()).toEqual([entry]);
  });

  it('skips an entry whose habit is gone', () => {
    const entry = makeLog('2026-11-26', 1);
    const x = setup({}, {}, [entry]);
    const deleted = x.remove(entry);
    x.store.getState().deleteHabit('habit-1');
    restoreEntries(x.store, deleted);
    expect(x.store.getState().bundles).toEqual({});
  });
});

describe('restorable', () => {
  it('lists only what Undo can put back', () => {
    const free = makeLog('2026-11-17', 1);
    const back = makeLog('2026-11-10', 1);
    const taken = makeLog('2026-11-24', 1);
    const older = makeLog('2026-11-03', 1);
    const x = setup(weeklyCheck, target(1), [older, back, free, taken]);
    const [f, b, m, o] = x.remove(free, back, taken, older);
    const gone = { entry: makeLog('2026-11-26', 1, 'deleted-habit'), keptIds: new Set<string>() };
    x.store.getState().restoreLog(back);
    x.store.getState().logEntry('habit-1', 1);
    expect(restorable(x.store.getState().bundles, [f, gone, b, m, o])).toEqual([f, o]);
  });

  it('asking changes nothing', () => {
    const [a, b] = [makeLog('2026-11-26', 1), makeLog('2026-11-26', 1)];
    const x = setup(dailyCheck, target(1), [a, b]);
    const deleted = x.remove(a, b);
    const held = [...deleted];
    const { bundles } = x.store.getState();
    expect(restorable(bundles, deleted)).toEqual(held);
    expect(deleted).toEqual(held);
    expect(x.store.getState().bundles).toBe(bundles);
    expect(x.logs()).toEqual([]);
  });
});

describe('holdDeleted', () => {
  it('holds both marks when a kept one is deleted next, and starts over for a new mark', () => {
    const [a, b] = [makeLog('2026-11-26', 1), makeLog('2026-11-26', 1)];
    const x = setup(dailyCheck, target(1), [a, b]);
    const held = holdDeleted(x.remove(a), x.remove(b), 'check');
    expect(held.map((d) => d.entry)).toEqual([a, b]);
    const again = x.store.getState().logEntry('habit-1', 1);
    expect(holdDeleted(held, x.remove(again), 'check').map((d) => d.entry)).toEqual([again]);
  });

  it('never brings an old mark back beside a newer one when a third is deleted', () => {
    const [a, b] = [makeLog('2026-11-26', 1), makeLog('2026-11-26', 1)];
    const x = setup(dailyCheck, target(3), [a, b]);
    const first = x.remove(a);
    const again = x.store.getState().logEntry('habit-1', 1);
    restoreEntries(x.store, holdDeleted(first, x.remove(b), 'check'));
    // `b` was deleted while the new mark was already there; `a` before it was made.
    expect(x.logs()).toHaveLength(2);
    expect(x.logs()).toEqual(expect.arrayContaining([again, b]));
  });

  it('keeps adding for the other measures', () => {
    const entry = makeLog('2026-11-26', 5);
    const x = setup({}, {}, [entry]);
    const held = x.remove(entry);
    const added = x.store.getState().logEntry('habit-1', 9);
    const both = holdDeleted(held, x.remove(added), 'minutes');
    expect(both.map((d) => d.entry)).toEqual([entry, added]);
  });
});
