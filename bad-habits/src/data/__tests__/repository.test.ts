/** @jest-environment node */
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { createRepository, type Repository } from '../repository';
import { makeDecision, makeHabit, makeLog, makeRevision } from '../../../test/factories';
import { createExpoLikeTestDb, createTestDb } from '../../../test/testDb';
import type { BackupData } from '@/backup/backupFile';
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

describe('replaceAll', () => {
  const otherData: BackupData = {
    habits: [
      makeHabit({ id: 'walk', name: 'Walk', sortOrder: 0 }),
      makeHabit({ id: 'tea', name: 'Tea', sortOrder: 1 }),
    ],
    revisions: [
      makeRevision({ id: 'rev-walk', habitId: 'walk' }),
      makeRevision({ id: 'rev-tea', habitId: 'tea' }),
    ],
    reminders: [{ ...reminder, habitId: 'tea' }],
    logs: [makeLog('2026-11-05', 20, 'walk')],
    decisions: [{ ...makeDecision('archived', '2026-11-20'), habitId: 'tea' }],
    settings: { 'settings.theme': 'light' },
  };

  function seedOld(r: Repository) {
    r.createHabit(makeHabit({ id: 'habit-1' }), makeRevision(), reminder);
    r.addLog(makeLog('2026-11-02', 10));
    r.addDecision(makeDecision('completed', '2026-11-20'));
    r.setSetting('notifications.handled', ['x']);
    r.setSetting('notifications.askedOnFirstLaunch', true);
    r.setSetting('settings.theme', 'dark');
    r.setSetting('settings.currency', 'BRL');
    r.setSetting('ack.habit-1', { levelUpsSeen: 2, finishSeen: true });
  }

  it('replaces everything but keeps phone bookkeeping settings', () => {
    const r = repo;
    seedOld(r);
    r.replaceAll(otherData);
    expect(r.getSetting('notifications.handled')).toEqual(['x']);
    expect(r.getSetting('notifications.askedOnFirstLaunch')).toBe(true);
    expect(r.getSetting('settings.theme')).toBe('light');
    expect(r.getSetting('settings.currency')).toBeUndefined();
    expect(r.getSetting('ack.habit-1')).toBeUndefined();
    expect(r.loadAll().map((b) => b.habit.id)).toEqual(otherData.habits.map((h) => h.id));
    expect(r.loadAll()).toEqual([
      {
        habit: otherData.habits[0],
        revisions: [otherData.revisions[0]],
        logs: otherData.logs,
        decisions: [],
        reminder: null,
      },
      {
        habit: otherData.habits[1],
        revisions: [otherData.revisions[1]],
        logs: [],
        decisions: otherData.decisions,
        reminder: otherData.reminders[0],
      },
    ]);
  });

  it('keeps the recap auto-shown keys, so a restore never reopens the review', () => {
    seedOld(repo);
    repo.setSetting('recap.autoShown.2026', true);
    repo.replaceAll({ ...otherData, settings: { 'recap.autoShown.2025': true } });
    expect(repo.getSetting('recap.autoShown.2026')).toBe(true);
    expect(repo.getSetting('recap.autoShown.2025')).toBeUndefined();
  });

  it('never overwrites phone bookkeeping settings from the data', () => {
    seedOld(repo);
    repo.replaceAll({
      ...otherData,
      settings: { 'notifications.handled': ['from-file'], 'settings.theme': 'light' },
    });
    expect(repo.getSetting('notifications.handled')).toEqual(['x']);
  });

  it('writes only the settings a backup includes', () => {
    seedOld(repo);
    repo.replaceAll({
      ...otherData,
      settings: {
        foo: 'bar',
        'settings.unknown': 1,
        'settings.theme': 'light',
        'ack.tea': { levelUpsSeen: 1, finishSeen: false },
        'ack.gone': { levelUpsSeen: 1, finishSeen: false },
      },
    });
    expect(repo.getSetting('foo')).toBeUndefined();
    expect(repo.getSetting('settings.unknown')).toBeUndefined();
    expect(repo.getSetting('ack.gone')).toBeUndefined();
    expect(repo.getSetting('settings.theme')).toBe('light');
    expect(repo.getSetting('ack.tea')).toEqual({ levelUpsSeen: 1, finishSeen: false });
  });

  it('replaces with empty data', () => {
    seedOld(repo);
    repo.replaceAll({
      habits: [],
      revisions: [],
      reminders: [],
      logs: [],
      decisions: [],
      settings: {},
    });
    expect(repo.loadAll()).toEqual([]);
    expect(repo.getSetting('settings.theme')).toBeUndefined();
    expect(repo.getSetting('notifications.handled')).toEqual(['x']);
  });

  it('rolls back when the replace fails midway', () => {
    seedOld(repo);
    const before = repo.loadAll();
    const broken: BackupData = {
      ...otherData,
      habits: [otherData.habits[0], { ...otherData.habits[1], name: null as unknown as string }],
    };
    expect(() => repo.replaceAll(broken)).toThrow();
    expect(repo.loadAll()).toEqual(before);
    expect(repo.getSetting('settings.theme')).toBe('dark');
    expect(repo.getSetting('settings.currency')).toBe('BRL');
    expect(repo.getSetting('ack.habit-1')).toEqual({ levelUpsSeen: 2, finishSeen: true });
  });

  it('runs in one transaction and joins an outer one on expo-like databases', () => {
    const expo = createExpoLikeTestDb();
    const r = createRepository(expo.db);
    seedOld(r);
    const before = expo.calls();
    r.replaceAll(otherData);
    expect(expo.calls() - before).toBe(1);
    r.transaction(() => r.replaceAll(otherData));
    expect(expo.calls() - before).toBe(2);
    expect(r.loadAll().map((b) => b.habit.id)).toEqual(['walk', 'tea']);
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

describe('migrations', () => {
  const folder = path.join(__dirname, '../../../drizzle');
  const run = (sqlite: Database.Database, file: string) => {
    const sql = fs.readFileSync(path.join(folder, file), 'utf8');
    for (const statement of sql.split('--> statement-breakpoint')) sqlite.exec(statement);
  };

  it('backfills decision seq in per-habit insertion order', () => {
    const sqlite = new Database(':memory:');
    run(sqlite, '0000_organic_taskmaster.sql');
    sqlite.exec(`
      INSERT INTO habits VALUES ('a', 'A', 'x', 'build_up', 'check', 'day', 1, NULL, NULL, '2026-11-01', 'active', 0);
      INSERT INTO habits VALUES ('b', 'B', 'x', 'build_up', 'check', 'day', 1, NULL, NULL, '2026-11-01', 'active', 1);
      INSERT INTO decisions VALUES ('d1', 'a', 'archived', '2026-11-16', NULL);
      INSERT INTO decisions VALUES ('d2', 'b', 'archived', '2026-11-16', NULL);
      INSERT INTO decisions VALUES ('d3', 'a', 'restored', '2026-11-17', NULL);
      INSERT INTO decisions VALUES ('d4', 'a', 'archived', '2026-11-17', NULL);
    `);
    run(sqlite, '0001_decision_seq.sql');
    run(sqlite, '0002_backfill_decision_seq.sql');
    expect(sqlite.prepare('SELECT id, seq FROM decisions ORDER BY id').all()).toEqual([
      { id: 'd1', seq: 1 },
      { id: 'd2', seq: 1 },
      { id: 'd3', seq: 2 },
      { id: 'd4', seq: 3 },
    ]);
  });

  const upToIcons = (sqlite: Database.Database) => {
    run(sqlite, '0000_organic_taskmaster.sql');
    run(sqlite, '0001_decision_seq.sql');
    run(sqlite, '0002_backfill_decision_seq.sql');
  };
  const addIcons = (sqlite: Database.Database) => {
    run(sqlite, '0003_even_molecule_man.sql');
    run(sqlite, '0004_backfill_habit_icon.sql');
  };

  it('backfills icons from emoji and keeps every habit, log and decision', () => {
    const sqlite = new Database(':memory:');
    upToIcons(sqlite);
    sqlite.exec(`
      INSERT INTO habits VALUES ('a', 'Read', '📚', 'build_up', 'minutes', 'day', 1, NULL, 'a reader', '2026-11-01', 'active', 0);
      INSERT INTO habits VALUES ('b', 'Wine', '🍷', 'cut_down', 'count', 'week', 1, NULL, NULL, '2026-11-01', 'active', 1);
      INSERT INTO logs VALUES ('l1', 'a', '2026-11-02', 10, '2026-11-02T12:00:00.000Z');
      INSERT INTO decisions VALUES ('d1', 'a', 'archived', '2026-11-16', NULL, 1);
    `);
    addIcons(sqlite);
    expect(sqlite.prepare('SELECT id, icon, unit FROM habits ORDER BY id').all()).toEqual([
      { id: 'a', icon: 'book-open', unit: null },
      { id: 'b', icon: 'wine', unit: null },
    ]);
    expect(sqlite.prepare("SELECT identity FROM habits WHERE id = 'a'").get()).toEqual({
      identity: 'a reader',
    });
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM logs').get()).toEqual({ n: 1 });
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM decisions').get()).toEqual({ n: 1 });
  });

  it('backfills unknown and empty emoji to unknown', () => {
    const sqlite = new Database(':memory:');
    upToIcons(sqlite);
    sqlite.exec(`
      INSERT INTO habits VALUES ('a', 'A', '🦄', 'build_up', 'check', 'day', 1, NULL, NULL, '2026-11-01', 'active', 0);
      INSERT INTO habits VALUES ('b', 'B', '', 'build_up', 'check', 'day', 1, NULL, NULL, '2026-11-01', 'active', 1);
    `);
    addIcons(sqlite);
    const icons = sqlite
      .prepare('SELECT icon FROM habits ORDER BY id')
      .all()
      .map((row) => (row as { icon: string }).icon);
    expect(icons).toEqual(['unknown', 'unknown']);
  });

  it('backfills emoji variants by their base emoji', () => {
    const sqlite = new Database(':memory:');
    upToIcons(sqlite);
    const variants = ['✍', '✍️', '☕️', '💪🏽', '🏃‍♀️', '📚✍️', '', '🦄'];
    const insert = sqlite.prepare(
      "INSERT INTO habits VALUES (?, 'H', ?, 'build_up', 'check', 'day', 1, NULL, NULL, '2026-11-01', 'active', ?)",
    );
    variants.forEach((emoji, i) => insert.run(`h${i}`, emoji, i));
    addIcons(sqlite);
    const icons = sqlite
      .prepare('SELECT icon FROM habits ORDER BY sort_order')
      .all()
      .map((row) => (row as { icon: string }).icon);
    expect(icons).toEqual([
      'pen-line',
      'pen-line',
      'coffee',
      'dumbbell',
      'footprints',
      'book-open',
      'unknown',
      'unknown',
    ]);
  });

  it('round-trips icon and unit', () => {
    const r = createRepository(createTestDb());
    r.createHabit(
      makeHabit({ icon: 'dumbbell', measure: 'count', unit: 'sessions' }),
      makeRevision(),
      null,
    );
    expect(r.loadAll()[0].habit).toMatchObject({ icon: 'dumbbell', unit: 'sessions' });
  });

  it('adds the singular unit empty and keeps every habit and log', () => {
    const sqlite = new Database(':memory:');
    upToIcons(sqlite);
    addIcons(sqlite);
    sqlite.exec(`
      INSERT INTO habits (id, name, emoji, icon, unit, kind, measure, period, week_start, created_on, status, sort_order)
        VALUES ('a', 'Read', '', 'book-open', 'pages', 'build_up', 'count', 'day', 1, '2026-11-01', 'active', 0);
      INSERT INTO logs VALUES ('l1', 'a', '2026-11-02', 1, '2026-11-02T12:00:00.000Z');
    `);
    run(sqlite, '0005_milky_dormammu.sql');
    expect(sqlite.prepare('SELECT id, name, unit, unit_one FROM habits').all()).toEqual([
      { id: 'a', name: 'Read', unit: 'pages', unit_one: null },
    ]);
    expect(sqlite.prepare('SELECT id, value FROM logs').all()).toEqual([{ id: 'l1', value: 1 }]);
  });

  it('round-trips unitOne', () => {
    const r = createRepository(createTestDb());
    r.createHabit(
      makeHabit({ measure: 'count', unit: 'glasses', unitOne: 'glass' }),
      makeRevision(),
      null,
    );
    expect(r.loadAll()[0].habit.unitOne).toBe('glass');
    r.updateHabitMeta('habit-1', { unit: 'cups', unitOne: 'cup' });
    expect(r.loadAll()[0].habit).toMatchObject({ unit: 'cups', unitOne: 'cup' });
    r.updateHabitMeta('habit-1', { unitOne: null });
    expect(r.loadAll()[0].habit.unitOne).toBeNull();
  });

  it('round-trips decision seq and loads same-day decisions in seq order', () => {
    const r = createRepository(createTestDb());
    r.createHabit(makeHabit(), makeRevision(), null);
    const later = { ...makeDecision('archived', '2026-11-17'), seq: 3 };
    const earlier = { ...makeDecision('restored', '2026-11-17'), seq: 2 };
    r.addDecision(later);
    r.addDecision(earlier);
    expect(r.loadAll()[0].decisions).toEqual([earlier, later]);
  });
});
