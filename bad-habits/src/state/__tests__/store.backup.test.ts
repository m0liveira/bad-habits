import * as service from '@/backup/backupService';
import { snapshot } from '@/backup/backupFile';
import { makeHabit, makeRevision } from '../../../test/factories';
import { createFakeRepository } from '../../../test/fakeRepository';
import { ackKey } from '../acknowledgements';
import { CLOSED_GROUPS_KEY } from '../homeGroups';
import { createAppStore, defaultSettings, type AppSettings } from '../store';

jest.mock('@/backup/backupService');

const clock = { now: () => new Date(2026, 10, 29, 9) };

describe('store.applyBackup', () => {
  it('reloads the store from the replaced data', async () => {
    const other = createFakeRepository();
    other.createHabit(
      makeHabit({ id: 'from-backup' }),
      makeRevision({ habitId: 'from-backup' }),
      null,
    );
    const file = snapshot(other, clock.now());

    const repo = createFakeRepository();
    repo.createHabit(makeHabit({ id: 'old' }), makeRevision({ habitId: 'old' }), null);
    jest.mocked(service.applyBackup).mockImplementation(async (r, f) => {
      r.replaceAll(f.data);
      return { savedPrevious: true };
    });
    const store = createAppStore(repo, clock);
    store.getState().init();
    expect(Object.keys(store.getState().bundles)).toEqual(['old']);

    expect(await store.getState().applyBackup(file)).toEqual({ savedPrevious: true });

    expect(Object.keys(store.getState().bundles)).toEqual(['from-backup']);
  });

  it('counts replacements, but no reload and no failed replacement', async () => {
    const repo = createFakeRepository();
    const file = snapshot(repo, clock.now());
    const store = createAppStore(repo, clock);
    store.getState().init();
    store.getState().init();
    expect(store.getState().replacements).toBe(0);
    jest.mocked(service.applyBackup).mockRejectedValueOnce(new Error('boom'));
    await expect(store.getState().applyBackup(file)).rejects.toThrow('boom');
    expect(store.getState().replacements).toBe(0);
    jest.mocked(service.applyBackup).mockResolvedValue({ savedPrevious: false });
    await store.getState().applyBackup(file);
    expect(store.getState().replacements).toBe(1);
  });

  it('passes the options on to the service', async () => {
    const repo = createFakeRepository();
    const file = snapshot(repo, clock.now());
    jest.mocked(service.applyBackup).mockResolvedValue({ savedPrevious: false });
    const store = createAppStore(repo, clock);
    await store.getState().applyBackup(file, { restoringPrevious: true });
    expect(service.applyBackup).toHaveBeenLastCalledWith(repo, file, clock.now(), {
      restoringPrevious: true,
    });
  });
});

it('store.previousData reads the copy of its own repository', async () => {
  const repo = createFakeRepository();
  const copy = { exportedAt: '2026-11-20T08:00:00.000Z', file: snapshot(repo, clock.now()) };
  jest.mocked(service.previousData).mockResolvedValue(copy);
  expect(await createAppStore(repo, clock).getState().previousData()).toBe(copy);
  expect(service.previousData).toHaveBeenLastCalledWith(repo);
});

describe('store.deleteAllData', () => {
  const mockFs = jest.requireMock<{
    __mock: { files: Map<string, string>; failNextWrite(): void };
  }>('expo-file-system').__mock;

  const changed: AppSettings = {
    currency: 'BRL',
    weekStart: 0,
    theme: 'dark',
    eveningCheck: { enabled: false, time: '20:00' },
  };

  function setUp() {
    const repo = createFakeRepository();
    repo.createHabit(makeHabit({ id: 'old' }), makeRevision({ habitId: 'old' }), null);
    repo.setSetting(ackKey('old'), { levelUpsSeen: 1, finishSeen: false });
    repo.setSetting(CLOSED_GROUPS_KEY, ['build_up']);
    repo.setSetting('recap.autoShown.2025', true);
    for (const [key, value] of Object.entries(changed)) repo.setSetting(`settings.${key}`, value);
    const store = createAppStore(repo, clock);
    store.getState().init();
    expect(store.getState().settings).toEqual(changed);
    return { repo, store };
  }

  beforeEach(() => {
    mockFs.files.clear();
    const actual = jest.requireActual<typeof service>('@/backup/backupService');
    jest.mocked(service.applyBackup).mockImplementation(actual.applyBackup);
  });

  it('empties habits and resets settings to their defaults, and keeps device keys', async () => {
    const { repo, store } = setUp();

    expect(await store.getState().deleteAllData()).toEqual({ savedPrevious: true });

    expect(repo.loadAll()).toEqual([]);
    expect(store.getState().bundles).toEqual({});
    expect(store.getState().acks).toEqual({});
    expect(store.getState().settings).toEqual({
      currency: 'EUR',
      weekStart: 1,
      theme: 'system',
      eveningCheck: { enabled: true, time: '21:30' },
    });
    expect(store.getState().closedGroups).toEqual(['build_up']);
    expect(repo.getSetting(CLOSED_GROUPS_KEY)).toEqual(['build_up']);
    expect(repo.getSetting('recap.autoShown.2025')).toBe(true);
    // A fresh start of the app reads the same.
    const restarted = createAppStore(repo, clock);
    restarted.getState().init();
    expect(restarted.getState().settings).toEqual(defaultSettings);
  });

  it("rejects and keeps the state when the copy can't be saved", async () => {
    const { repo, store } = setUp();
    const state = store.getState();
    const before = snapshot(repo, clock.now());
    mockFs.failNextWrite();

    await expect(store.getState().deleteAllData()).rejects.toThrow('No space left');

    expect(store.getState()).toBe(state);
    expect(snapshot(repo, clock.now())).toEqual(before);
  });
});
