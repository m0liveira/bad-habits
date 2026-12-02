/** @jest-environment node */
import { createRepository, type Repository } from '@/data/repository';
import type { Reminder } from '@/domain/types';
import { selectHabitState } from '@/state/selectors';
import { createAppStore } from '@/state/store';
import { makeDecision, makeHabit, makeLog, makeRevision } from '../../../test/factories';
import { createTestDb } from '../../../test/testDb';
import { mockBackup } from '@/dev/mockData';
import { MAX_LOG_VALUE, maxGoalValue } from '@/domain/constants';
import { addDays } from '@/domain/engine';
import {
  backupFileName,
  isDeviceSettingKey,
  isIncludedSettingKey,
  MAX_BACKUP_BYTES,
  parseBackup,
  snapshot,
  type BackupFile,
} from '../backupFile';

const exportedAt = new Date(Date.UTC(2026, 10, 29, 10));

const reminder: Reminder = {
  habitId: 'read',
  enabled: true,
  time: '07:30',
  daysMask: 0b0111110,
  whenWhere: 'After coffee',
};

let source: Repository;
let target: Repository;

function seed(repo: Repository): void {
  repo.createHabit(
    makeHabit({ id: 'read', why: 'Calm', identity: 'a reader' }),
    makeRevision({ id: 'rev-read', habitId: 'read' }),
    reminder,
  );
  repo.createHabit(
    makeHabit({
      id: 'wine',
      name: 'Wine',
      icon: 'wine',
      kind: 'cut_down',
      measure: 'count',
      unit: 'glasses',
      unitOne: 'glass',
      period: 'week',
      sortOrder: 1,
    }),
    makeRevision({
      id: 'rev-wine',
      habitId: 'wine',
      finalGoal: null,
      startPercent: null,
      baseline: 10,
      limit: 7,
    }),
    null,
  );
  repo.addRevision(
    makeRevision({ id: 'rev-read-2', habitId: 'read', effectiveFrom: '2026-11-15' }),
  );
  repo.addLog(makeLog('2026-11-02', 10, 'read'));
  repo.addLog(makeLog('2026-11-03', 15, 'read'));
  repo.addLog(makeLog('2026-11-03', 2, 'wine'));
  repo.addDecision({
    ...makeDecision('level_up_goal', '2026-11-20', { newFinalGoal: 45 }),
    habitId: 'read',
  });
  repo.addDecision({ ...makeDecision('keep_guarding', '2026-11-21'), habitId: 'wine' });
  repo.setSetting('settings.currency', 'USD');
  repo.setSetting('settings.eveningCheck', { enabled: false, time: '20:00' });
  repo.setSetting('ack.read', { levelUpsSeen: 1, finishSeen: false });
  repo.setSetting('notifications.handled', ['n-1']);
  repo.setSetting('notifications.askedOnFirstLaunch', true);
  repo.setSetting('recap.autoShown.2026', true);
}

beforeEach(() => {
  source = createRepository(createTestDb());
  target = createRepository(createTestDb());
  seed(source);
});

const fileOf = (text: string): BackupFile => {
  const parsed = parseBackup(text);
  if (!parsed.ok) throw new Error(`expected a valid backup, got ${parsed.reason}`);
  return parsed.file;
};

describe('snapshot', () => {
  it('builds the envelope with every row and only the backed-up settings', () => {
    const file = snapshot(source, exportedAt);
    expect(file).toMatchObject({
      app: 'bad-habits',
      format: 1,
      exportedAt: '2026-11-29T10:00:00.000Z',
    });
    expect(file.data.habits.map((h) => h.id)).toEqual(['read', 'wine']);
    expect(file.data.revisions).toHaveLength(3);
    expect(file.data.reminders).toEqual([reminder]);
    expect(file.data.logs).toHaveLength(3);
    expect(file.data.decisions).toHaveLength(2);
    expect(file.data.settings).toEqual({
      'settings.currency': 'USD',
      'settings.eveningCheck': { enabled: false, time: '20:00' },
      'ack.read': { levelUpsSeen: 1, finishSeen: false },
    });
  });

  it('keeps the auto-shown key out of backups', () => {
    expect(isIncludedSettingKey('recap.autoShown.2026', new Set(['read', 'wine']))).toBe(false);
    expect(Object.keys(snapshot(source, exportedAt).data.settings)).not.toContain(
      'recap.autoShown.2026',
    );
  });
});

describe('closed groups', () => {
  it('closed groups stay out of the export and survive an import', () => {
    source.setSetting('home.closedGroups', ['day:build_up']);
    expect(Object.keys(snapshot(source, exportedAt).data.settings)).not.toContain(
      'home.closedGroups',
    );
    target.setSetting('home.closedGroups', ['week:fixed']);
    target.replaceAll(fileOf(JSON.stringify(snapshot(source, exportedAt))).data);
    expect(target.getSetting('home.closedGroups')).toEqual(['week:fixed']);
  });
});

describe('onboarding seen', () => {
  it('is phone bookkeeping', () => {
    expect(isDeviceSettingKey('onboarding.seen')).toBe(true);
  });

  it('stays out of the export', () => {
    source.setSetting('onboarding.seen', true);
    expect(isIncludedSettingKey('onboarding.seen', new Set(['read', 'wine']))).toBe(false);
    expect(Object.keys(snapshot(source, exportedAt).data.settings)).not.toContain(
      'onboarding.seen',
    );
  });

  it('a seen phone stays seen through an import', () => {
    target.setSetting('onboarding.seen', true);
    const file = snapshot(source, exportedAt);
    target.replaceAll({
      ...file.data,
      settings: { ...file.data.settings, 'onboarding.seen': false },
    });
    expect(target.getSetting('onboarding.seen')).toBe(true);
  });

  it('an unseen phone stays unseen through an import of a file that says seen', () => {
    const file = snapshot(source, exportedAt);
    target.replaceAll({
      ...file.data,
      settings: { ...file.data.settings, 'onboarding.seen': true },
    });
    expect(target.getSetting('onboarding.seen')).toBeUndefined();
  });
});

describe('round trip', () => {
  it('round-trips a snapshot through JSON and replaceAll', () => {
    const file = snapshot(source, exportedAt);
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.ok).toBe(true);
    target.replaceAll((parsed as { file: BackupFile }).file.data);
    expect(target.loadAll()).toEqual(source.loadAll());
    expect(target.getSetting('settings.currency')).toBe('USD');
    expect(target.getSetting('settings.eveningCheck')).toEqual({ enabled: false, time: '20:00' });
    expect(target.getSetting('ack.read')).toEqual(source.getSetting('ack.read'));
    expect(target.getSetting('notifications.handled')).toBeUndefined();
  });

  it('a restarted habit exports and imports unchanged', () => {
    let day = '2026-11-25T09:00:00';
    const store = createAppStore(source, { now: () => new Date(day) });
    store.getState().init();
    store.getState().complete('read');
    day = '2026-11-29T09:00:00';
    store.getState().restartHabit('read', store.getState().restartDraft('read'));

    const parsed = fileOf(JSON.stringify(snapshot(source, exportedAt)));
    expect(parsed.format).toBe(1);
    target.replaceAll(parsed.data);
    expect(target.loadAll()).toEqual(source.loadAll());
    const [read] = target.loadAll();
    expect(read.habit.status).toBe('active');
    expect(read.decisions.map((d) => [d.type, d.at])).toEqual([
      ['level_up_goal', '2026-11-20'],
      ['completed', '2026-11-25'],
      ['restored', '2026-11-29'],
    ]);
    const imported = createAppStore(target, { now: () => new Date(day) });
    imported.getState().init();
    expect(selectHabitState(imported.getState(), 'read')).toEqual(
      selectHabitState(store.getState(), 'read'),
    );
  });

  it('exports unitOne', () => {
    const parsed = fileOf(JSON.stringify(snapshot(source, exportedAt)));
    expect(parsed.format).toBe(1);
    expect(parsed.data.habits.map((h) => h.unitOne)).toEqual([null, 'glass']);
    target.replaceAll(parsed.data);
    expect(target.loadAll().map((b) => b.habit.unitOne)).toEqual([null, 'glass']);
  });

  it.each([
    ['without unitOne', undefined],
    ['with a null unitOne', null],
  ])('imports a backup %s', (_, unitOne) => {
    const file = snapshot(source, exportedAt);
    const older = {
      ...file,
      // JSON.stringify leaves out an undefined key.
      data: { ...file.data, habits: file.data.habits.map((h) => ({ ...h, unitOne })) },
    };
    const parsed = fileOf(JSON.stringify(older));
    expect(parsed.data.habits.map((h) => h.unitOne)).toEqual([null, null]);
    target.replaceAll(parsed.data);
    const habits = target.loadAll().map((b) => b.habit);
    expect(habits).toEqual(source.loadAll().map((b) => ({ ...b.habit, unitOne: null })));
    expect(target.loadAll().map((b) => b.logs)).toEqual(source.loadAll().map((b) => b.logs));
  });

  it('restores a backup whose habits carry keys this build does not know', () => {
    const file = snapshot(source, exportedAt);
    const newer = {
      ...file,
      data: { ...file.data, habits: file.data.habits.map((h) => ({ ...h, later: 'x' })) },
    };
    target.replaceAll(fileOf(JSON.stringify(newer)).data);
    expect(target.loadAll()).toEqual(source.loadAll());
  });

  it('round-trips non-ASCII text', () => {
    const repo = createRepository(createTestDb());
    repo.createHabit(
      makeHabit({ id: 'ler', name: 'Ler ✨', why: 'Dormir é melhor', identity: 'leitora 📚' }),
      makeRevision({ habitId: 'ler' }),
      { ...reminder, habitId: 'ler', whenWhere: 'Depois do café, no sofá' },
    );
    target.replaceAll(fileOf(JSON.stringify(snapshot(repo, exportedAt))).data);
    expect(target.loadAll()[0].habit).toMatchObject({
      name: 'Ler ✨',
      why: 'Dormir é melhor',
      identity: 'leitora 📚',
    });
    expect(target.loadAll()[0].reminder?.whenWhere).toBe('Depois do café, no sofá');
  });

  it('round-trips a switched-off reminder whose time was never finished', () => {
    // The form lets a reminder that is off keep a half-typed time; such rows may already exist.
    const repo = createRepository(createTestDb());
    repo.createHabit(makeHabit({ id: 'nap' }), makeRevision({ habitId: 'nap' }), {
      ...reminder,
      habitId: 'nap',
      enabled: false,
      time: '7:3',
    });
    const parsed = parseBackup(JSON.stringify(snapshot(repo, exportedAt)));
    expect(parsed.ok).toBe(true);
    target.replaceAll((parsed as { file: BackupFile }).file.data);
    expect(target.loadAll()).toEqual(repo.loadAll());
  });

  it('accepts nullable fields', () => {
    const repo = createRepository(createTestDb());
    repo.createHabit(
      makeHabit({
        id: 'walk',
        kind: 'fixed',
        measure: 'check',
        why: null,
        identity: null,
        unit: null,
      }),
      makeRevision({
        habitId: 'walk',
        finalGoal: null,
        startPercent: null,
        target: 5,
        finalTotal: null,
        endless: true,
      }),
      { ...reminder, habitId: 'walk', whenWhere: null },
    );
    const file = fileOf(JSON.stringify(snapshot(repo, exportedAt)));
    target.replaceAll(file.data);
    expect(target.loadAll()).toEqual(repo.loadAll());
  });
});

describe('parseBackup', () => {
  let file: BackupFile;
  beforeEach(() => {
    file = snapshot(source, exportedAt);
  });

  const withData = (patch: Partial<BackupFile['data']>): string =>
    JSON.stringify({ ...file, data: { ...file.data, ...patch } });
  const withSettings = (patch: Record<string, unknown>): string =>
    withData({ settings: { ...file.data.settings, ...patch } });

  it('accepts the largest log values and edge times', () => {
    const text = withData({
      logs: [{ ...file.data.logs[0], value: MAX_LOG_VALUE.minutes }],
      reminders: [{ ...reminder, time: '23:59', daysMask: 127 }],
      settings: { 'settings.eveningCheck': { enabled: true, time: '00:00' } },
    });
    expect(parseBackup(text).ok).toBe(true);
  });

  it('ignores settings a backup does not include', () => {
    const text = withSettings({
      foo: 'bar',
      'settings.unknown': 1,
      'ack.gone': 'anything',
      'notifications.handled': 'not a list',
    });
    expect(parseBackup(text).ok).toBe(true);
  });

  it('summarises habits and entries', () => {
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.ok && parsed.summary).toEqual({
      habits: 2,
      entries: 3,
      exportedAt: '2026-11-29T10:00:00.000Z',
    });
  });

  it('accepts an older format', () => {
    expect(parseBackup(JSON.stringify({ ...file, format: 0 })).ok).toBe(true);
  });

  it('accepts an empty backup', () => {
    const empty = snapshot(createRepository(createTestDb()), exportedAt);
    expect(parseBackup(JSON.stringify(empty))).toMatchObject({
      ok: true,
      summary: { habits: 0, entries: 0 },
    });
  });

  it.each([
    ['not json', () => 'nope', 'invalid'],
    ['json that is not an object', () => '[1, 2]', 'invalid'],
    ['another app', () => JSON.stringify({ ...file, app: 'other' }), 'invalid'],
    ['a missing format', () => JSON.stringify({ ...file, format: undefined }), 'invalid'],
    ['a missing exportedAt', () => JSON.stringify({ ...file, exportedAt: 5 }), 'invalid'],
    ['missing data', () => JSON.stringify({ ...file, data: null }), 'invalid'],
    ['a missing table', () => withData({ logs: undefined }), 'invalid'],
    [
      'settings that are a list',
      () => withData({ settings: [] as unknown as Record<string, unknown> }),
      'invalid',
    ],
    [
      'a log for a missing habit',
      () => withData({ logs: [...file.data.logs, makeLog('2026-11-04', 1, 'gone')] }),
      'invalid',
    ],
    [
      'a revision for a missing habit',
      () =>
        withData({
          revisions: [...file.data.revisions, makeRevision({ id: 'x', habitId: 'gone' })],
        }),
      'invalid',
    ],
    [
      'a reminder for a missing habit',
      () => withData({ reminders: [{ ...reminder, habitId: 'gone' }] }),
      'invalid',
    ],
    [
      'a decision for a missing habit',
      () => withData({ decisions: [{ ...file.data.decisions[0], habitId: 'gone' }] }),
      'invalid',
    ],
    [
      'a habit without a name',
      () =>
        withData({ habits: [{ ...file.data.habits[0], name: undefined as unknown as string }] }),
      'invalid',
    ],
    [
      'a habit with an unknown kind',
      () =>
        withData({
          habits: [{ ...file.data.habits[0], kind: 'grow' as 'fixed' }, file.data.habits[1]],
        }),
      'invalid',
    ],
    [
      'a habit with a numeric unit',
      () =>
        withData({
          habits: [{ ...file.data.habits[0], unit: 3 as unknown as string }, file.data.habits[1]],
        }),
      'invalid',
    ],
    [
      'a habit with a numeric singular unit',
      () =>
        withData({
          habits: [
            { ...file.data.habits[0], unitOne: 3 as unknown as string },
            file.data.habits[1],
          ],
        }),
      'invalid',
    ],
    [
      'a duplicate habit id',
      () => withData({ habits: [...file.data.habits, file.data.habits[0]] }),
      'invalid',
    ],
    [
      'a duplicate log id',
      () => withData({ logs: [...file.data.logs, file.data.logs[0]] }),
      'invalid',
    ],
    [
      'a revision with a string goal',
      () =>
        withData({
          revisions: [{ ...file.data.revisions[0], finalGoal: '30' as unknown as number }],
        }),
      'invalid',
    ],
    [
      'a revision without endless',
      () =>
        withData({
          revisions: [{ ...file.data.revisions[0], endless: undefined as unknown as boolean }],
        }),
      'invalid',
    ],
    [
      'a log with a fractional value',
      () => withData({ logs: [{ ...file.data.logs[0], value: 1.5 }] }),
      'invalid',
    ],
    [
      'a reminder with an enabled string',
      () => withData({ reminders: [{ ...reminder, enabled: 'yes' as unknown as boolean }] }),
      'invalid',
    ],
    [
      'a decision with a bad payload',
      () =>
        withData({
          decisions: [{ ...file.data.decisions[0], payload: { newFinalGoal: 'many' } as never }],
        }),
      'invalid',
    ],
    [
      'an exportedAt that is not a time',
      () => JSON.stringify({ ...file, exportedAt: 'soon' }),
      'invalid',
    ],
    [
      'a habit without revisions',
      () => withData({ revisions: file.data.revisions.filter((r) => r.habitId !== 'wine') }),
      'invalid',
    ],
    ['a currency the app lacks', () => withSettings({ 'settings.currency': 'JPY' }), 'invalid'],
    ['a week starting on Wednesday', () => withSettings({ 'settings.weekStart': 3 }), 'invalid'],
    ['an unknown theme', () => withSettings({ 'settings.theme': 'blue' }), 'invalid'],
    [
      'an evening check without enabled',
      () => withSettings({ 'settings.eveningCheck': { time: '21:30' } }),
      'invalid',
    ],
    [
      'an evening check at 25:00',
      () => withSettings({ 'settings.eveningCheck': { enabled: true, time: '25:00' } }),
      'invalid',
    ],
    ['an acknowledgement that is text', () => withSettings({ 'ack.read': 'seen' }), 'invalid'],
    [
      'an acknowledgement with negative level-ups',
      () => withSettings({ 'ack.read': { levelUpsSeen: -1, finishSeen: false } }),
      'invalid',
    ],
    [
      'an impossible createdOn',
      () =>
        withData({
          habits: [{ ...file.data.habits[0], createdOn: '2026-02-30' }, file.data.habits[1]],
        }),
      'invalid',
    ],
    [
      'an unpadded effectiveFrom',
      () =>
        withData({
          revisions: file.data.revisions.map((r) => ({ ...r, effectiveFrom: '2026-1-5' })),
        }),
      'invalid',
    ],
    [
      'a log date that is not a date',
      () => withData({ logs: [{ ...file.data.logs[0], date: 'yesterday' }] }),
      'invalid',
    ],
    [
      'a decision in month 13',
      () => withData({ decisions: [{ ...file.data.decisions[0], at: '2026-13-01' }] }),
      'invalid',
    ],
    [
      'a reminder at 7:30',
      () => withData({ reminders: [{ ...reminder, time: '7:30' }] }),
      'invalid',
    ],
    [
      'a switched-off reminder with a numeric time',
      () => withData({ reminders: [{ ...reminder, enabled: false, time: 730 as never }] }),
      'invalid',
    ],
    [
      'a reminder at 24:00',
      () => withData({ reminders: [{ ...reminder, time: '24:00' }] }),
      'invalid',
    ],
    [
      'a reminder on an eighth day',
      () => withData({ reminders: [{ ...reminder, daysMask: 128 }] }),
      'invalid',
    ],
    ['a log of zero', () => withData({ logs: [{ ...file.data.logs[0], value: 0 }] }), 'invalid'],
    [
      'a minutes log over a day',
      () => withData({ logs: [{ ...file.data.logs[0], value: MAX_LOG_VALUE.minutes + 1 }] }),
      'invalid',
    ],
    [
      'a count log over the cap',
      () => withData({ logs: [{ ...file.data.logs[2], value: MAX_LOG_VALUE.count + 1 }] }),
      'invalid',
    ],
    ['a newer format', () => JSON.stringify({ ...file, format: 2 }), 'newer'],
  ])('rejects %s', (_, text, reason) => {
    expect(parseBackup(text())).toEqual({ ok: false, reason });
  });

  it('rejects files over 20 MB', () => {
    expect(parseBackup('x'.repeat(MAX_BACKUP_BYTES + 1))).toEqual({
      ok: false,
      reason: 'tooLarge',
    });
  });

  it('measures size in UTF-8 bytes', () => {
    // 7 million 3-byte characters are 21 MB, though the string is only 7 million units long.
    expect(parseBackup('✨'.repeat(7_000_000))).toEqual({ ok: false, reason: 'tooLarge' });
  });
});

describe('hostile files', () => {
  const today = '2026-11-29';
  let file: BackupFile;
  beforeEach(() => {
    file = snapshot(source, exportedAt);
  });

  /** A copy of the valid file with `edit` applied to its data. */
  const edited = (edit: (data: BackupFile['data']) => void): string => {
    const copy = JSON.parse(JSON.stringify(file)) as BackupFile;
    edit(copy.data);
    return JSON.stringify(copy);
  };
  const rev = (data: BackupFile['data'], id: string) => data.revisions.find((r) => r.id === id)!;
  const habit = (data: BackupFile['data'], id: string) => data.habits.find((h) => h.id === id)!;
  const invalid = { ok: false, reason: 'invalid' };
  const readMax = maxGoalValue('minutes', 'day');
  const wineMax = maxGoalValue('count', 'week');

  /** Turns the wine habit into a fixed one, with the given revision fields. */
  const asFixed = (
    data: BackupFile['data'],
    measure: 'count' | 'check',
    fields: Partial<BackupFile['data']['revisions'][number]>,
  ): void => {
    habit(data, 'wine').kind = 'fixed';
    habit(data, 'wine').measure = measure;
    Object.assign(rev(data, 'rev-wine'), {
      baseline: null,
      limit: null,
      target: 3,
      finalTotal: null,
      endless: true,
      ...fields,
    });
  };

  it.each([
    ['a final goal of 0', (d: BackupFile['data']) => (rev(d, 'rev-read').finalGoal = 0)],
    ['a negative final goal', (d: BackupFile['data']) => (rev(d, 'rev-read').finalGoal = -1)],
    [
      'a final goal over the cap',
      (d: BackupFile['data']) => (rev(d, 'rev-read').finalGoal = readMax + 1),
    ],
    ['a start percent of 0', (d: BackupFile['data']) => (rev(d, 'rev-read').startPercent = 0)],
    ['a start percent of 110', (d: BackupFile['data']) => (rev(d, 'rev-read').startPercent = 110)],
    ['a start target of 0', (d: BackupFile['data']) => (rev(d, 'rev-read').startTarget = 0)],
    [
      'a start target over the cap',
      (d: BackupFile['data']) =>
        (rev(d, 'rev-read').startTarget = maxGoalValue('minutes', 'month') + 1),
    ],
    ['a baseline equal to the limit', (d: BackupFile['data']) => (rev(d, 'rev-wine').baseline = 7)],
    ['a negative limit', (d: BackupFile['data']) => (rev(d, 'rev-wine').limit = -1)],
    [
      'a baseline over the cap',
      (d: BackupFile['data']) => (rev(d, 'rev-wine').baseline = wineMax + 1),
    ],
    ['a fixed target of 0', (d: BackupFile['data']) => asFixed(d, 'count', { target: 0 })],
    [
      'a final total under the target',
      (d: BackupFile['data']) => asFixed(d, 'count', { target: 3, finalTotal: 2, endless: false }),
    ],
    [
      'a new final goal of 0',
      (d: BackupFile['data']) =>
        (d.decisions.find((x) => x.type === 'level_up_goal')!.payload = { newFinalGoal: 0 }),
    ],
    [
      'a new final goal over the cap',
      (d: BackupFile['data']) =>
        (d.decisions.find((x) => x.type === 'level_up_goal')!.payload = {
          newFinalGoal: readMax + 1,
        }),
    ],
    [
      'a createdOn before 2000',
      (d: BackupFile['data']) => (habit(d, 'read').createdOn = '1999-12-31'),
    ],
    [
      'a log dated more than a year ahead',
      (d: BackupFile['data']) => (d.logs[0].date = addDays(today, 367)),
    ],
    ['a 201-character name', (d: BackupFile['data']) => (habit(d, 'read').name = 'a'.repeat(201))],
    [
      'a yes/no habit with no target',
      (d: BackupFile['data']) => asFixed(d, 'check', { target: null }),
    ],
    [
      'a yes/no habit with target 0',
      (d: BackupFile['data']) => asFixed(d, 'check', { target: 0, finalTotal: 5, endless: false }),
    ],
    [
      'a 65-character log createdAt',
      (d: BackupFile['data']) => (d.logs[0].createdAt = 'a'.repeat(65)),
    ],
    [
      'a 17-character reminder time',
      (d: BackupFile['data']) => (d.reminders[0].time = 'a'.repeat(17)),
    ],
    [
      'a 20,001-character why',
      (d: BackupFile['data']) => (habit(d, 'read').why = 'a'.repeat(20_001)),
    ],
    ['a 65-character icon', (d: BackupFile['data']) => (habit(d, 'read').icon = 'a'.repeat(65))],
    ['a path-like habit id', (d: BackupFile['data']) => (habit(d, 'read').id = '../settings')],
    ['a 65-character log habitId', (d: BackupFile['data']) => (d.logs[0].habitId = 'a'.repeat(65))],
  ])('refuses %s', (_name, edit) => {
    expect(parseBackup(edited(edit), today)).toEqual(invalid);
  });

  it('accepts the mockup backup', () => {
    expect(parseBackup(JSON.stringify(mockBackup(today, {})), today).ok).toBe(true);
  });

  it('accepts a snapshot round trip', () => {
    expect(parseBackup(JSON.stringify(file), today).ok).toBe(true);
  });

  /** A file with `count` habits (each with one revision), built over the valid file's first habit. */
  const manyHabits = (
    count: number,
    createdOn: string,
    extra: (data: BackupFile['data'], id: string) => void = () => undefined,
  ): string =>
    edited((d) => {
      const baseHabit = habit(d, 'read');
      const baseRevision = rev(d, 'rev-read');
      d.habits = [];
      d.revisions = [];
      d.reminders = [];
      d.logs = [];
      d.decisions = [];
      for (let i = 0; i < count; i++) {
        const id = `h${i}`;
        d.habits.push({ ...baseHabit, id, createdOn, sortOrder: i });
        d.revisions.push({ ...baseRevision, id: `r${i}`, habitId: id, effectiveFrom: createdOn });
        extra(d, id);
      }
    });

  it('refuses more than 1,000 habits', () => {
    expect(parseBackup(manyHabits(1001, '2026-11-01'), today)).toEqual(invalid);
    expect(parseBackup(manyHabits(1000, '2026-11-01'), today).ok).toBe(true);
  });

  it('refuses 500 daily habits created in 2000', () => {
    expect(parseBackup(manyHabits(500, '2000-01-01'), today)).toEqual(invalid);
  });

  it('refuses one daily habit from 2000 with 40,000 revisions', () => {
    const text = manyHabits(1, '2000-01-01', (d, id) => {
      for (let i = 0; i < 40_000; i++) {
        d.revisions.push({ ...d.revisions[0], id: `x${i}`, habitId: id });
      }
    });
    expect(parseBackup(text, today)).toEqual(invalid);
  });

  it('skips the volume budget (and only it) when told the data is the phone own', () => {
    const text = manyHabits(500, '2000-01-01');
    expect(parseBackup(text, today)).toEqual(invalid);
    expect(parseBackup(text, today, { checkVolume: false }).ok).toBe(true);
    expect(parseBackup(manyHabits(1001, '2026-11-01'), today, { checkVolume: false }).ok).toBe(
      true,
    );
    const broken = edited((d) => {
      d.habits[0].createdOn = 'nope';
    });
    expect(parseBackup(broken, today, { checkVolume: false })).toEqual(invalid);
  });

  it('charges a completed habit only up to its completion', () => {
    const completed = manyHabits(500, '2000-01-01', (d, id) => {
      d.habits[d.habits.length - 1].status = 'completed';
      d.decisions.push({
        id: `${id}-c`,
        habitId: id,
        type: 'completed',
        at: '2000-02-01',
        payload: null,
        seq: 0,
      });
    });
    expect(parseBackup(completed, today).ok).toBe(true);
    // A completed habit with no completed decision is charged to today, like an active one.
    const undecided = manyHabits(500, '2000-01-01', (d) => {
      d.habits[d.habits.length - 1].status = 'completed';
    });
    expect(parseBackup(undecided, today)).toEqual(invalid);
  });

  it.each([
    ['a restore on a later day', '2000-01-02', 0, '2000-01-03', 1],
    ['a restore the same day, later by seq', '2000-01-02', 0, '2000-01-02', 1],
  ])(
    'still charges to today a completed habit the engine restarted: %s',
    (_n, doneAt, doneSeq, restoredAt, restoredSeq) => {
      const text = manyHabits(1000, '2000-01-01', (d, id) => {
        d.habits[d.habits.length - 1].status = 'completed';
        d.decisions.push(
          {
            id: `${id}-c`,
            habitId: id,
            type: 'completed',
            at: doneAt,
            payload: null,
            seq: doneSeq,
          },
          {
            id: `${id}-r`,
            habitId: id,
            type: 'restored',
            at: restoredAt,
            payload: null,
            seq: restoredSeq,
          },
        );
      });
      expect(parseBackup(text, today)).toEqual(invalid);
    },
  );

  it('charges the completion even when status disagrees with the decisions', () => {
    const text = manyHabits(500, '2000-01-01', (d, id) => {
      d.decisions.push({
        id: `${id}-c`,
        habitId: id,
        type: 'completed',
        at: '2000-02-01',
        payload: null,
        seq: 0,
      });
    });
    expect(parseBackup(text, today).ok).toBe(true);
  });

  it('accepts a heavy real user: 50 habits from ten years ago with 4 revisions and 4 decisions', () => {
    const text = manyHabits(50, addDays(today, -3650), (d, id) => {
      for (let i = 0; i < 3; i++) {
        d.revisions.push({ ...d.revisions[0], id: `${id}-x${i}`, habitId: id });
      }
      for (let i = 0; i < 4; i++) {
        d.decisions.push({
          id: `${id}-d${i}`,
          habitId: id,
          type: 'keep_guarding',
          at: today,
          payload: null,
          seq: i,
        });
      }
    });
    expect(parseBackup(text, today).ok).toBe(true);
  });

  it('keeps only the two known keys of a decision payload', () => {
    const text = edited((d) => {
      const decision = d.decisions.find((x) => x.type === 'level_up_goal')!;
      Object.assign(decision.payload as object, { extra: 'x'.repeat(1000) });
    });
    const parsed = parseBackup(text, today);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const kept = parsed.file.data.decisions.find((x) => x.type === 'level_up_goal')!;
      expect(kept.payload).toEqual({ newFinalGoal: 45 });
      expect(
        parsed.file.data.decisions.find((x) => x.type === 'keep_guarding')!.payload,
      ).toBeNull();
    }
  });

  it('refuses an exportedAt over 64 characters', () => {
    const copy = JSON.parse(JSON.stringify(file)) as BackupFile;
    copy.exportedAt = `2026-11-29T10:00:00.000Z${' '.repeat(40)}`;
    expect(parseBackup(JSON.stringify(copy), today)).toEqual(invalid);
  });

  it('accepts a 5,000-character why', () => {
    const text = edited((d) => (habit(d, 'read').why = 'a'.repeat(5000)));
    expect(parseBackup(text, today).ok).toBe(true);
  });

  it('accepts a log dated a year ahead of the import day', () => {
    const text = edited((d) => (d.logs[0].date = addDays(today, 366)));
    expect(parseBackup(text, today).ok).toBe(true);
  });

  it('accepts 200-character names and UUID and mock- ids', () => {
    const text = edited((d) => {
      habit(d, 'read').name = 'a'.repeat(200);
      habit(d, 'wine').id = 'mock-wine';
      for (const rows of [d.revisions, d.logs, d.decisions, d.reminders]) {
        for (const row of rows) if (row.habitId === 'wine') row.habitId = 'mock-wine';
      }
      d.logs[0].id = '123e4567-e89b-12d3-a456-426614174000';
    });
    expect(parseBackup(text, today).ok).toBe(true);
  });

  it('accepts what the app itself writes: a carried start target above a lowered goal', () => {
    const text = edited((d) => {
      Object.assign(rev(d, 'rev-read'), { finalGoal: 20, startTarget: 24 });
    });
    expect(parseBackup(text, today).ok).toBe(true);
  });

  it('accepts a cut-down limit of 0 and a yes/no fixed habit', () => {
    expect(
      parseBackup(
        edited((d) => (rev(d, 'rev-wine').limit = 0)),
        today,
      ).ok,
    ).toBe(true);
    const check = edited((d) => {
      asFixed(d, 'check', { target: 1 });
      for (const log of d.logs) if (log.habitId === 'wine') log.value = 1;
    });
    expect(parseBackup(check, today).ok).toBe(true);
  });

  it('accepts a yes/no habit from older versions with a target and a total', () => {
    const text = edited((d) => {
      asFixed(d, 'check', { target: 5, finalTotal: 20, endless: false });
      for (const log of d.logs) if (log.habitId === 'wine') log.value = 1;
    });
    expect(parseBackup(text, today).ok).toBe(true);
  });

  it('accepts a fixed habit with a total at or above its target', () => {
    const text = edited((d) => asFixed(d, 'count', { target: 3, finalTotal: 3, endless: false }));
    expect(parseBackup(text, today).ok).toBe(true);
  });
});

describe('backupFileName', () => {
  it('names the file by local date', () => {
    expect(backupFileName(new Date(2026, 10, 29, 23))).toBe('bad-habits-backup-2026-11-29.json');
  });
});
