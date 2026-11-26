/** @jest-environment node */
import { emptyDraft, type HabitDraft } from '@/domain/habitForm';
import { createRepository } from '@/data/repository';
import type { Clock } from '@/lib/clock';
import { createExpoLikeTestDb } from '../../../test/testDb';
import { selectHabitState } from '../selectors';
import { createAppStore } from '../store';

// The store against the real repository on a database that, like expo-sqlite, cannot nest
// transactions: every store write must open at most one.

function setup(iso: string) {
  let current = new Date(iso);
  const clock: Clock & { set(next: string): void } = {
    now: () => current,
    set: (next) => {
      current = new Date(next);
    },
  };
  const expo = createExpoLikeTestDb();
  const repo = createRepository(expo.db);
  const store = createAppStore(repo, clock);
  store.getState().init();
  return { store, clock, repo, calls: expo.calls };
}

const read30: HabitDraft = { ...emptyDraft, name: 'Read', measure: 'minutes', finalGoal: 30 };

const isoOf = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

describe('app store on expo-like transactions', () => {
  it('updateHabit writes meta, revision and reminder in one transaction', () => {
    const { store, clock, repo, calls } = setup('2026-11-26T09:00:00');
    const id = store.getState().createHabit({ ...read30, period: 'week' });
    clock.set('2026-12-02T09:00:00');
    store.getState().refreshToday();
    const before = calls();
    store.getState().updateHabit(id, { ...read30, period: 'week', name: 'Reading', finalGoal: 40 });
    expect(calls() - before).toBe(1);
    const [bundle] = repo.loadAll();
    expect(bundle.habit.name).toBe('Reading');
    expect(bundle.revisions.map((r) => r.finalGoal)).toEqual([30, 40]);
  });

  it('chooseLevelUp writes the decision and revision in one transaction', () => {
    const { store, clock, repo, calls } = setup('2026-10-01T09:00:00');
    const id = store.getState().createHabit(read30);
    for (let i = 0; i < 84; i++) {
      clock.set(`${isoOf(new Date(2026, 9, 1 + i))}T09:00:00`);
      store.getState().refreshToday();
      store.getState().logEntry(id, 30);
    }
    clock.set('2026-12-24T09:00:00');
    store.getState().refreshToday();
    expect(selectHabitState(store.getState(), id).awaitingFinishChoice).toBe(true);
    const before = calls();
    store.getState().chooseLevelUp(id, 60);
    expect(calls() - before).toBe(1);
    const [bundle] = repo.loadAll();
    expect(bundle.decisions.at(-1)?.payload).toEqual({ newFinalGoal: 60 });
    expect(bundle.revisions.at(-1)?.finalGoal).toBe(60);
  });
});
