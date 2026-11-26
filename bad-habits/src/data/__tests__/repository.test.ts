/** @jest-environment node */
import { createRepository, type Repository } from '../repository';
import { makeDecision, makeHabit, makeLog, makeRevision } from '../../../test/factories';
import { createExpoLikeTestDb, createTestDb } from '../../../test/testDb';
import type { Reminder } from '@/domain/types';

const reminder: Reminder = {
  habitId: 'habit-1',
  enabled: true,
  time: '07:30',
  daysMask: 0b0111110,
  whenWhere: 'After coffee, at the desk',
};

let repo: Repository;

beforeEach(() => {
  repo = createRepository(createTestDb());
});

function seed() {
  repo.createHabit(makeHabit({ why: 'Calm', identity: 'a reader' }), makeRevision(), reminder);
}

describe('repository', () => {
  it('round-trips a created habit', () => {
    const habit = makeHabit({ why: 'Calm', identity: 'a reader' });
    const revision = makeRevision({ endless: true, limit: 5, baseline: 10 });
    repo.createHabit(habit, revision, reminder);
    expect(repo.loadAll()).toEqual([
      { habit, revisions: [revision], logs: [], decisions: [], reminder },
    ]);
  });

  it('round-trips a habit without a reminder and null fields', () => {
    const habit = makeHabit();
    const revision = makeRevision({ endless: false });
    repo.createHabit(habit, revision, null);
    expect(repo.loadAll()).toEqual([
      { habit, revisions: [revision], logs: [], decisions: [], reminder: null },
    ]);
  });

  it('keeps two logs on the same date', () => {
    seed();
    repo.addLog(makeLog('2026-11-02', 10));
    repo.addLog(makeLog('2026-11-02', 5));
    expect(
      repo
        .loadAll()[0]
        .logs.map((l) => l.value)
        .sort(),
    ).toEqual([10, 5].sort());
  });

  it('updates and deletes logs', () => {
    seed();
    const log = makeLog('2026-11-02', 10);
    repo.addLog(log);
    repo.updateLog(log.id, 12);
    expect(repo.loadAll()[0].logs[0].value).toBe(12);
    repo.deleteLog(log.id);
    expect(repo.loadAll()[0].logs).toEqual([]);
  });

  it('round-trips decisions with and without payload', () => {
    seed();
    const a = makeDecision('level_up_goal', '2026-11-20', { newFinalGoal: 45 });
    const b = makeDecision('keep_guarding', '2026-11-21');
    repo.addDecision(a);
    repo.addDecision(b);
    const decisions = repo.loadAll()[0].decisions;
    expect(decisions).toHaveLength(2);
    expect(decisions).toEqual(expect.arrayContaining([a, b]));
  });

  it('cascades deleteHabit to everything it owns', () => {
    seed();
    repo.addLog(makeLog('2026-11-02', 10));
    repo.addDecision(makeDecision('completed', '2026-11-20'));
    repo.deleteHabit('habit-1');
    expect(repo.loadAll()).toEqual([]);
    // a new habit with the same id starts clean, proving no orphans remain
    repo.createHabit(makeHabit(), makeRevision(), null);
    expect(repo.loadAll()[0]).toMatchObject({
      revisions: [expect.anything()],
      logs: [],
      decisions: [],
      reminder: null,
    });
  });

  it('replaces a revision with the same effectiveFrom', () => {
    seed();
    repo.addRevision(makeRevision({ id: 'rev-2', finalGoal: 60 }));
    const revisions = repo.loadAll()[0].revisions;
    expect(revisions).toHaveLength(1);
    expect(revisions[0]).toMatchObject({ id: 'rev-2', finalGoal: 60 });
    repo.addRevision(makeRevision({ id: 'rev-3', effectiveFrom: '2026-12-01' }));
    expect(repo.loadAll()[0].revisions.map((r) => r.effectiveFrom)).toEqual([
      '2026-11-01',
      '2026-12-01',
    ]);
  });

  it('updates habit meta', () => {
    seed();
    repo.updateHabitMeta('habit-1', { name: 'Read more', status: 'archived', why: null });
    expect(repo.loadAll()[0].habit).toMatchObject({
      name: 'Read more',
      status: 'archived',
      why: null,
      identity: 'a reader',
    });
  });

  it('upserts a reminder', () => {
    seed();
    repo.upsertReminder({ ...reminder, enabled: false, time: '21:00' });
    expect(repo.loadAll()[0].reminder).toEqual({ ...reminder, enabled: false, time: '21:00' });
  });

  it('stores settings as JSON', () => {
    expect(repo.getSetting('currency')).toBeUndefined();
    repo.setSetting('currency', 'EUR');
    expect(repo.getSetting<string>('currency')).toBe('EUR');
    repo.setSetting('currency', 'BRL');
    expect(repo.getSetting<string>('currency')).toBe('BRL');
    repo.setSetting('prefs', { a: [1, 2] });
    expect(repo.getSetting('prefs')).toEqual({ a: [1, 2] });
  });

  it('rolls back a transaction when the callback throws', () => {
    expect(() =>
      repo.transaction(() => {
        seed();
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(repo.loadAll()).toEqual([]);
  });

  it('returns the transaction result', () => {
    expect(repo.transaction(() => 42)).toBe(42);
  });
});

describe('repository on expo-like (non-nesting) transactions', () => {
  it('runs a multi-write method inside an outer transaction with a single BEGIN', () => {
    const expo = createExpoLikeTestDb();
    const r = createRepository(expo.db);
    r.createHabit(makeHabit(), makeRevision(), reminder);
    const before = expo.calls();
    r.transaction(() => {
      r.updateHabitMeta('habit-1', { name: 'Reading' });
      r.addRevision(makeRevision({ id: 'rev-2', effectiveFrom: '2026-11-08', finalGoal: 40 }));
      r.upsertReminder(reminder);
    });
    expect(expo.calls() - before).toBe(1);
    expect(r.loadAll()[0].revisions.map((rev) => rev.finalGoal)).toEqual([30, 40]);
  });

  it('nests createHabit inside an outer transaction and rolls both back on error', () => {
    const expo = createExpoLikeTestDb();
    const r = createRepository(expo.db);
    expect(() =>
      r.transaction(() => {
        r.createHabit(makeHabit(), makeRevision(), reminder);
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(r.loadAll()).toEqual([]);
    expect(expo.calls()).toBe(1);
  });

  it('opens its own transaction for a standalone multi-write call', () => {
    const expo = createExpoLikeTestDb();
    const r = createRepository(expo.db);
    r.createHabit(makeHabit(), makeRevision(), null);
    r.addRevision(makeRevision({ id: 'rev-2', effectiveFrom: '2026-11-08' }));
    expect(expo.calls()).toBe(2);
  });
});
