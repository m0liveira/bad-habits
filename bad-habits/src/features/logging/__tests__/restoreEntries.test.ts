import type { Habit, LogEntry, Revision } from '@/domain/types';
import { createAppStore } from '@/state/store';
import { makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { restoreEntries } from '../restoreEntries';

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) }; // Thursday

function storeWith(habit: Partial<Habit>, revision: Partial<Revision>, logs: LogEntry[]) {
  const repo = createFakeRepository();
  repo.createHabit(makeHabit(habit), makeRevision(revision), null);
  for (const l of logs) repo.addLog(l);
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

const weeklyCheck: Partial<Habit> = { kind: 'fixed', measure: 'check', period: 'week' };
const target = (n: number): Partial<Revision> => ({
  finalGoal: null,
  startPercent: null,
  target: n,
  endless: true,
});

describe('restoreEntries', () => {
  it('puts back every mark of an old yes/no habit with a higher target', () => {
    const logs = [makeLog('2026-11-23', 1), makeLog('2026-11-24', 1), makeLog('2026-11-25', 1)];
    const store = storeWith(weeklyCheck, target(3), logs);
    for (const l of logs) store.getState().deleteLog('habit-1', l.id);
    restoreEntries(store, logs);
    expect(store.getState().bundles['habit-1'].logs).toEqual(logs);
  });

  it('restores the entries of other periods when one period is taken', () => {
    const kept = makeLog('2026-11-26', 1);
    const taken = makeLog('2026-11-24', 1);
    const free = makeLog('2026-11-17', 1);
    const store = storeWith(weeklyCheck, target(1), [kept]);
    restoreEntries(store, [taken, free]);
    expect(store.getState().bundles['habit-1'].logs).toEqual([free, kept]);
  });

  it('adds back an entry of another measure next to the ones of its period', () => {
    const kept = makeLog('2026-11-26', 5);
    const deleted = makeLog('2026-11-26', 9);
    const store = storeWith({}, {}, [kept]);
    restoreEntries(store, [deleted]);
    expect(store.getState().bundles['habit-1'].logs).toHaveLength(2);
  });

  it('adds an entry once when pressed twice', () => {
    const deleted = makeLog('2026-11-26', 9);
    const store = storeWith({}, {}, []);
    restoreEntries(store, [deleted]);
    restoreEntries(store, [deleted]);
    expect(store.getState().bundles['habit-1'].logs).toEqual([deleted]);
  });

  it('skips an entry whose habit is gone', () => {
    const store = storeWith({}, {}, []);
    restoreEntries(store, [makeLog('2026-11-26', 1, 'gone')]);
    expect(store.getState().bundles).toHaveProperty('habit-1');
    expect(store.getState().bundles.gone).toBeUndefined();
  });
});
