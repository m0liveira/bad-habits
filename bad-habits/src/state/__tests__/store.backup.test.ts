import * as service from '@/backup/backupService';
import { snapshot } from '@/backup/backupFile';
import { makeHabit, makeRevision } from '../../../test/factories';
import { createFakeRepository } from '../../../test/fakeRepository';
import { ackKey } from '../acknowledgements';
import { CLOSED_GROUPS_KEY } from '../homeGroups';
import { shouldShowOnboarding } from '@/features/onboarding/onboardingGate';
import { createAppStore, defaultSettings, ONBOARDING_SEEN_KEY, type AppSettings } from '../store';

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

  describe("keeps the phone's onboarding seen", () => {
    const mockFs = jest.requireMock<{ __mock: { files: Map<string, string> } }>(
      'expo-file-system',
    ).__mock;

    beforeEach(() => {
      mockFs.files.clear();
      const actual = jest.requireActual<typeof service>('@/backup/backupService');
      jest.mocked(service.applyBackup).mockImplementation(actual.applyBackup);
    });

    /** A backup from another phone, with an `onboarding.seen` written into it by hand. */
    function fileWithSeen(seen: unknown, habits = true) {
      const other = createFakeRepository();
      if (habits) other.createHabit(makeHabit({ id: 'b' }), makeRevision({ habitId: 'b' }), null);
      const file = snapshot(other, clock.now());
      return {
        ...file,
        data: { ...file.data, settings: { ...file.data.settings, [ONBOARDING_SEEN_KEY]: seen } },
      };
    }

    /** A fresh phone: the launch stored `onboarding.seen` as false. */
    function freshPhone() {
      const repo = createFakeRepository();
      repo.setSetting(ONBOARDING_SEEN_KEY, false);
      const store = createAppStore(repo, clock);
      store.getState().init();
      expect(store.getState().onboardingPending).toBe(true);
      return { repo, store };
    }

    it('importing a backup with habits on an unseen phone marks it seen (moving phones)', async () => {
      const { repo, store } = freshPhone();
      await store.getState().applyBackup(fileWithSeen(undefined));
      expect(store.getState().onboardingSeen).toBe(true);
      expect(repo.getSetting(ONBOARDING_SEEN_KEY)).toBe(true);
    });

    it('an unseen phone with nothing stored is marked seen by an import with habits too', async () => {
      const repo = createFakeRepository();
      const store = createAppStore(repo, clock);
      store.getState().init();
      await store.getState().applyBackup(fileWithSeen(false));
      expect(repo.getSetting(ONBOARDING_SEEN_KEY)).toBe(true);
    });

    it('Restore previous data with habits marks it seen as well', async () => {
      const { repo, store } = freshPhone();
      repo.createHabit(makeHabit({ id: 'mine' }), makeRevision({ habitId: 'mine' }), null);
      store.getState().init();
      // Delete all keeps the fresh phone's stored false and leaves a copy with the habit.
      await store.getState().deleteAllData();
      expect(repo.getSetting(ONBOARDING_SEEN_KEY)).toBe(false);
      expect(store.getState().onboardingPending).toBe(true);
      expect(store.getState().onboardingSeen).toBe(false);
      const actual = jest.requireActual<typeof service>('@/backup/backupService');
      const previous = await actual.previousData(repo);
      await store.getState().applyBackup(previous!.file, { restoringPrevious: true });
      expect(Object.keys(store.getState().bundles)).toEqual(['mine']);
      expect(repo.getSetting(ONBOARDING_SEEN_KEY)).toBe(true);
    });

    it('a backup with no habits leaves a fresh phone unseen', async () => {
      const { repo, store } = freshPhone();
      await store.getState().applyBackup(fileWithSeen(true, false));
      expect(store.getState().onboardingSeen).toBe(false);
      expect(repo.getSetting(ONBOARDING_SEEN_KEY)).toBe(false);
    });

    it('a seen phone stays seen after restoring a file that says unseen', async () => {
      const repo = createFakeRepository();
      const store = createAppStore(repo, clock);
      store.getState().init();
      store.getState().markOnboardingSeen();
      await store.getState().applyBackup(fileWithSeen(false));
      expect(store.getState().onboardingSeen).toBe(true);
      expect(repo.getSetting(ONBOARDING_SEEN_KEY)).toBe(true);
    });

    it('an unseen phone stays unseen after restoring a file with no habits that says seen', async () => {
      const repo = createFakeRepository();
      const store = createAppStore(repo, clock);
      store.getState().init();
      await store.getState().applyBackup(fileWithSeen(true, false));
      expect(store.getState().onboardingSeen).toBe(false);
      expect(repo.getSetting(ONBOARDING_SEEN_KEY)).toBeUndefined();
    });

    it('restoring the previous data (the safety copy) keeps it too', async () => {
      const repo = createFakeRepository();
      repo.createHabit(makeHabit({ id: 'mine' }), makeRevision({ habitId: 'mine' }), null);
      const store = createAppStore(repo, clock);
      store.getState().init();
      store.getState().markOnboardingSeen();
      expect(await store.getState().applyBackup(fileWithSeen(false))).toEqual({
        savedPrevious: true,
      });
      const actual = jest.requireActual<typeof service>('@/backup/backupService');
      const previous = await actual.previousData(repo);
      expect(Object.keys(previous!.file.data.settings)).not.toContain(ONBOARDING_SEEN_KEY);
      await store.getState().applyBackup(previous!.file, { restoringPrevious: true });
      expect(Object.keys(store.getState().bundles)).toEqual(['mine']);
      expect(store.getState().onboardingSeen).toBe(true);
    });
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

  it('leaves onboarding seen, so a phone emptied this way does not show it again', async () => {
    const { repo, store } = setUp();
    store.getState().markOnboardingSeen();

    await store.getState().deleteAllData();

    expect(repo.loadAll()).toEqual([]);
    expect(store.getState().onboardingSeen).toBe(true);
    const restarted = createAppStore(repo, clock);
    restarted.getState().init();
    expect(restarted.getState().onboardingSeen).toBe(true);
    expect(
      shouldShowOnboarding({
        seen: restarted.getState().onboardingSeen,
        pending: restarted.getState().onboardingPending,
        habitCount: Object.keys(restarted.getState().bundles).length,
        source: 'plain',
      }),
    ).toBe('skip');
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
