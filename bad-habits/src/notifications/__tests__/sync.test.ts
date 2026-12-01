import { AppState as RNAppState, type AppStateStatus } from 'react-native';
import * as Notifications from 'expo-notifications';
import { t } from 'i18next';
import { emptyDraft, type HabitDraft } from '@/domain/habitForm';
import { initI18n } from '@/i18n';
import { createAppStore } from '@/state/store';
import { installFakePhone } from '../../../test/fakePhone';
import { createFakeRepository } from '../../../test/fakeRepository';
import type { PlannedNotification } from '../plan';
import { repairNotifications, syncNotifications } from '../scheduler';
import { startNotificationSync } from '../sync';

initI18n();
const atTime = (hour: number, minute: number, day = 26) => new Date(2026, 10, day, hour, minute, 0);
let clock = atTime(9, 0);
const now = () => clock;

const read: HabitDraft = {
  ...emptyDraft,
  name: 'Read',
  measure: 'minutes',
  finalGoal: 30,
  reminder: { ...emptyDraft.reminder, enabled: true },
};

function setup() {
  const store = createAppStore(createFakeRepository(), { now });
  store.getState().init();
  const sync = jest.fn(async (_plan: PlannedNotification[]) => {});
  const repair = jest.fn(
    async (_plan: PlannedNotification[], _due: string | null, _at: Date) => {},
  );
  const stop = startNotificationSync(store, { sync, repair, t, now });
  return { store, sync, repair, stop };
}

const flush = async (ms = 500) => {
  await jest.advanceTimersByTimeAsync(ms);
};

beforeEach(() => {
  clock = atTime(9, 0);
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe('startNotificationSync', () => {
  it('syncs once after start, and debounces rapid changes into one sync', async () => {
    const { store, sync, stop } = setup();
    await flush();
    expect(sync).toHaveBeenCalledTimes(1);

    const id = store.getState().createHabit(read);
    await flush(200);
    store.getState().logEntry(id, 1);
    await flush(200);
    store.getState().logEntry(id, 1);
    expect(sync).toHaveBeenCalledTimes(1);
    await flush();
    expect(sync).toHaveBeenCalledTimes(2);
    const plan = sync.mock.calls[1][0];
    expect(plan.filter((n) => n.kind === 'reminder')).toHaveLength(1);
    stop();
  });

  it('skips a sync when the plan has not changed', async () => {
    const { store, sync, stop } = setup();
    await flush();
    store.getState().acknowledge('x', { levelUpsSeen: 0, finishSeen: false });
    await flush();
    expect(sync).toHaveBeenCalledTimes(1);
    stop();
  });

  it('re-plans when the evening check is turned off', async () => {
    const { store, sync, stop } = setup();
    store.getState().createHabit(read);
    await flush();
    expect(sync.mock.calls[0][0].some((n) => n.kind === 'evening')).toBe(true);
    store.getState().setSetting('eveningCheck', { enabled: false, time: '21:30' });
    await flush();
    expect(sync.mock.calls[1][0].some((n) => n.kind === 'evening')).toBe(false);
    stop();
  });

  it('keeps syncing after one planning error', async () => {
    const store = createAppStore(createFakeRepository(), { now });
    store.getState().init();
    store.getState().createHabit(read);
    const sync = jest.fn(async (_plan: PlannedNotification[]) => {});
    let fail = true;
    const flaky = ((...args: Parameters<typeof t>) => {
      if (fail) throw new Error('boom');
      return t(...args);
    }) as unknown as typeof t;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const stop = startNotificationSync(store, { sync, repair: jest.fn(), t: flaky, now });
    await flush();
    expect(sync).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    fail = false;
    store.getState().setSetting('eveningCheck', { enabled: false, time: '21:30' });
    await flush();
    expect(sync).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    stop();
  });

  describe('when the app changes state', () => {
    let changeTo: (status: AppStateStatus) => void;
    const remove = jest.fn();
    beforeEach(() => {
      remove.mockClear();
      RNAppState.currentState = 'active';
      jest.spyOn(RNAppState, 'addEventListener').mockImplementation((_type, listener) => {
        changeTo = (status) => {
          RNAppState.currentState = status;
          (listener as (s: AppStateStatus) => void)(status);
        };
        return { remove } as unknown as ReturnType<typeof RNAppState.addEventListener>;
      });
    });
    afterEach(() => {
      jest.restoreAllMocks();
      RNAppState.currentState = 'active';
    });

    it('syncs a change that comes in the background at once, one run after the other', async () => {
      const { store, sync, stop } = setup();
      const id = store.getState().createHabit(read);
      await flush();
      changeTo('background');
      let finish = () => {};
      sync.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
      store.getState().archive(id);
      await flush(0);
      expect(sync).toHaveBeenCalledTimes(2);
      expect(sync.mock.calls[1][0]).toEqual([]);
      store.getState().createHabit({ ...read, name: 'Walk' });
      await flush(0);
      expect(sync).toHaveBeenCalledTimes(2);
      finish();
      await flush(0);
      expect(sync).toHaveBeenCalledTimes(3);
      expect(sync.mock.calls[2][0].some((n) => n.kind === 'reminder')).toBe(true);
      expect(jest.getTimerCount()).toBe(0);
      stop();
    });

    it('waits for changes to settle again after the return', async () => {
      const { store, sync, stop } = setup();
      await flush();
      changeTo('background');
      changeTo('active');
      store.getState().createHabit(read);
      await flush(499);
      expect(sync).toHaveBeenCalledTimes(1);
      await flush(1);
      expect(sync).toHaveBeenCalledTimes(2);
      stop();
    });

    it('still waits before the first sync when it starts in the background', async () => {
      RNAppState.currentState = 'background';
      const { sync, stop } = setup();
      await flush(499);
      expect(sync).not.toHaveBeenCalled();
      await flush(1);
      expect(sync).toHaveBeenCalledTimes(1);
      stop();
    });

    it('syncs a pending change at once when the app leaves the foreground', async () => {
      const { store, sync, stop } = setup();
      const id = store.getState().createHabit(read);
      await flush();
      store.getState().archive(id);
      changeTo('background');
      // Android stops JavaScript timers while the app is paused, so none may be needed here.
      await flush(0);
      expect(sync).toHaveBeenCalledTimes(2);
      expect(sync.mock.calls[1][0].some((n) => n.kind === 'reminder')).toBe(false);
      await flush();
      expect(sync).toHaveBeenCalledTimes(2);
      stop();
    });

    it('does nothing on leaving when no change is pending', async () => {
      const { sync, stop } = setup();
      await flush();
      changeTo('background');
      await flush();
      expect(sync).toHaveBeenCalledTimes(1);
      stop();
    });

    it('repairs an unchanged plan once when the app returns, without replacing it', async () => {
      const { store, sync, repair, stop } = setup();
      store.getState().createHabit(read);
      await flush();
      changeTo('active');
      await flush(200);
      changeTo('active');
      await flush(499);
      expect(repair).not.toHaveBeenCalled();
      await flush(1);
      expect(repair.mock.calls).toEqual([[sync.mock.calls[0][0], null, clock]]);
      store.getState().acknowledge('x', { levelUpsSeen: 0, finishSeen: false });
      await flush();
      expect(repair).toHaveBeenCalledTimes(1);
      expect(sync).toHaveBeenCalledTimes(1);
      stop();
    });

    it('repairs after returning even when a sync was still running', async () => {
      const { sync, repair, stop } = setup();
      let finish = () => {};
      sync.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
      await flush();
      changeTo('active');
      await flush();
      finish();
      await flush();
      expect(sync).toHaveBeenCalledTimes(1);
      expect(repair).toHaveBeenCalledTimes(1);
      stop();
    });

    it('replaces everything when a change comes with the return', async () => {
      const { store, sync, repair, stop } = setup();
      await flush();
      store.getState().createHabit(read);
      changeTo('active');
      await flush();
      expect(sync).toHaveBeenCalledTimes(2);
      expect(repair).not.toHaveBeenCalled();
      stop();
    });

    it('replaces everything on the first sync of a run, the app returning or not', async () => {
      const { sync, repair, stop } = setup();
      changeTo('active');
      await flush();
      expect(sync).toHaveBeenCalledTimes(1);
      expect(repair).not.toHaveBeenCalled();
      stop();
    });

    it('repairs, not replaces, when only the passing of time changed the plan', async () => {
      const { store, sync, repair, stop } = setup();
      store.getState().createHabit(read);
      await flush();
      // The evening check's time passes: tonight's entry leaves the plan.
      clock = atTime(21, 33);
      changeTo('active');
      await flush();
      const ids = (call: number) => repair.mock.calls[call][0].map((n) => n.id);
      expect(ids(0)).not.toContain('evening:2026-11-26');
      expect(repair.mock.calls[0][1]).toBe('evening:2026-11-26');
      // The next morning: one more evening joins the plan.
      clock = atTime(8, 3, 27);
      store.getState().refreshToday();
      changeTo('active');
      await flush();
      expect(ids(1)).toContain('evening:2026-12-03');
      expect(repair.mock.calls[1][1]).toBeNull();
      expect(sync).toHaveBeenCalledTimes(1);
      stop();
    });

    it('replaces, so the due evening check goes, once everything is done', async () => {
      const { store, sync, repair, stop } = setup();
      const id = store.getState().createHabit(read);
      await flush();
      clock = atTime(21, 33);
      changeTo('active');
      await flush();
      store.getState().logEntry(id, 30);
      await flush();
      expect(repair).toHaveBeenCalledTimes(1);
      expect(sync).toHaveBeenCalledTimes(2);
      stop();
    });

    it('does not replace for a log after the evening time that leaves a habit open', async () => {
      const { store, sync, stop } = setup();
      const id = store.getState().createHabit(read);
      store.getState().createHabit({ ...read, name: 'Walk' });
      await flush();
      clock = atTime(21, 31);
      store.getState().logEntry(id, 30);
      await flush();
      expect(sync).toHaveBeenCalledTimes(1);
      stop();
    });

    describe('on a phone', () => {
      const tonight = 'evening:2026-11-26';
      let phone: ReturnType<typeof installFakePhone>;
      beforeEach(() => {
        phone = installFakePhone();
      });

      /** Two reminders and the evening check are set in the morning; now it is just past 21:30. */
      async function duePending() {
        const store = createAppStore(createFakeRepository(), { now });
        store.getState().init();
        const id = store.getState().createHabit(read);
        store.getState().createHabit({ ...read, name: 'Walk' });
        const sync = { sync: syncNotifications, repair: repairNotifications };
        const stop = startNotificationSync(store, { ...sync, t, now });
        await flush();
        expect(phone.has(tonight)).toBe(true);
        jest.mocked(Notifications.cancelAllScheduledNotificationsAsync).mockClear();
        jest.mocked(Notifications.scheduleNotificationAsync).mockClear();
        clock = atTime(21, 33);
        changeTo('background');
        changeTo('active');
        await flush();
        return { store, id, stop };
      }

      it('leaves due reminders and the due evening check pending on a return', async () => {
        const { store, id, stop } = await duePending();
        store.getState().logEntry(id, 1);
        changeTo('active');
        await flush();
        expect(phone.has(tonight)).toBe(true);
        expect([...phone.keys()].filter((key) => key.startsWith('reminder:'))).toHaveLength(2);
        expect(Notifications.cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
        expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
        stop();
      });

      it('cancels the due evening check once it is turned off', async () => {
        const { store, stop } = await duePending();
        store.getState().setSetting('eveningCheck', { enabled: false, time: '21:30' });
        await flush();
        expect(phone.has(tonight)).toBe(false);
        stop();
      });

      it('cancels the due evening check once everything is done', async () => {
        const { store, stop } = await duePending();
        for (const id of Object.keys(store.getState().bundles)) store.getState().logEntry(id, 30);
        await flush();
        expect(phone.has(tonight)).toBe(false);
        stop();
      });

      it('Delete all data leaves nothing scheduled, the due evening check included', async () => {
        const { store, stop } = await duePending();
        expect(phone.size).toBeGreaterThan(2);
        const deleted = store.getState().deleteAllData();
        await flush();
        expect(await deleted).toEqual({ savedPrevious: true });
        expect(phone.size).toBe(0);
        stop();
      });

      it('Delete all data is synced at once when the app is left right after it', async () => {
        const { store, stop } = await duePending();
        await store.getState().deleteAllData();
        changeTo('background');
        await flush(0);
        expect(phone.size).toBe(0);
        stop();
      });

      it('Delete all data that ends after the app was left leaves nothing scheduled', async () => {
        const { store, stop } = await duePending();
        changeTo('background');
        await store.getState().deleteAllData();
        // Android runs no timers now, and the app may not come back for days.
        await flush(0);
        expect(phone.size).toBe(0);
        expect(jest.getTimerCount()).toBe(0);
        stop();
      });

      it('sets everything again in a new run of the app', async () => {
        const { store, stop } = await duePending();
        stop();
        const sync = { sync: syncNotifications, repair: repairNotifications };
        const stopNext = startNotificationSync(store, { ...sync, t, now });
        await flush();
        expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
        expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(phone.size);
        stopNext();
      });
    });

    it('retries a failed sync when the app returns, without another change', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const { sync, stop } = setup();
      sync.mockRejectedValueOnce(new Error('boom'));
      await flush();
      expect(warn).toHaveBeenCalledTimes(1);
      changeTo('background');
      changeTo('active');
      await flush();
      expect(sync).toHaveBeenCalledTimes(2);
      stop();
      expect(remove).toHaveBeenCalledTimes(1);
    });
  });

  it('does not retry a failed sync by itself', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { sync, stop } = setup();
    sync.mockRejectedValue(new Error('boom'));
    await flush(60_000);
    expect(sync).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    stop();
  });

  it('stops listening after stop()', async () => {
    const { store, sync, stop } = setup();
    stop();
    store.getState().createHabit(read);
    await flush();
    expect(sync).not.toHaveBeenCalled();
  });
});
