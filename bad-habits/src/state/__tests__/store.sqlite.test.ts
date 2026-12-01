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

  it('editLogs writes every entry in one transaction, and a failure part-way writes none', () => {
    const { store, repo, calls } = setup('2026-11-26T09:00:00');
    const id = store.getState().createHabit(read30);
    const a = store.getState().logEntry(id, 6);
    const b = store.getState().logEntry(id, 9);
    const edits = [
      { logId: a.id, value: 12 },
      { logId: b.id, value: 15 },
    ];
    const real = repo.updateLog.bind(repo);
    let n = 0;
    repo.updateLog = (logId, value) => {
      if (++n === 2) throw new Error('disk full');
      real(logId, value);
    };
    expect(() => store.getState().editLogs(id, edits)).toThrow('disk full');
    const values = (list: { value: number }[]) => list.map((l) => l.value).sort();
    expect(values(repo.loadAll()[0].logs)).toEqual([6, 9]);
    expect(values(store.getState().bundles[id].logs)).toEqual([6, 9]);
    repo.updateLog = real;
    const before = calls();
    store.getState().editLogs(id, edits);
    expect(calls() - before).toBe(1);
    expect(values(repo.loadAll()[0].logs)).toEqual([12, 15]);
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

  describe('restartHabit', () => {
    /** Read, logged Nov 1–16 (one level up) and completed on the 17th; today is the 20th. */
    function completed() {
      const s = setup('2026-11-01T09:00:00');
      const id = s.store.getState().createHabit(read30);
      for (let day = 1; day <= 16; day++) {
        s.clock.set(`${isoOf(new Date(2026, 10, day))}T09:00:00`);
        s.store.getState().logEntry(id, 30);
      }
      s.clock.set('2026-11-17T09:00:00');
      s.store.getState().refreshToday();
      s.store.getState().acknowledge(id, { levelUpsSeen: 1, finishSeen: true });
      s.store.getState().complete(id);
      s.clock.set('2026-11-20T09:00:00');
      return { ...s, id };
    }

    it('a restarted habit survives a reload', () => {
      const { store, clock, repo, calls, id } = completed();
      const before = calls();
      store.getState().restartHabit(id, { ...read30, finalGoal: 50 });
      expect(calls() - before).toBe(1);

      const next = createAppStore(repo, clock);
      next.getState().init();
      expect(next.getState().bundles).toEqual(store.getState().bundles);
      const bundle = next.getState().bundles[id];
      expect(bundle.habit.status).toBe('active');
      expect(bundle.logs).toHaveLength(16);
      expect(bundle.decisions.map((d) => [d.type, d.at])).toEqual([
        ['completed', '2026-11-17'],
        ['restored', '2026-11-20'],
      ]);
      expect(next.getState().acks[id]).toEqual({ levelUpsSeen: 1, finishSeen: false });
      expect(selectHabitState(next.getState(), id)).toMatchObject({
        levelIndex: 0,
        currentTarget: 10,
        startedOn: '2026-11-20',
        finishReached: false,
      });
    });

    it('a restart that fails on its last write leaves nothing behind', () => {
      const { store, repo, id } = completed();
      const before = repo.loadAll();
      repo.upsertReminder = () => {
        throw new Error('disk full');
      };
      expect(() => store.getState().restartHabit(id, { ...read30, finalGoal: 50 })).toThrow(
        'disk full',
      );
      expect(repo.loadAll()).toEqual(before);
    });
  });
});
