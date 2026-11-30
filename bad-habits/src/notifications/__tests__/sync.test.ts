import { AppState as RNAppState, type AppStateStatus } from 'react-native';
import { t } from 'i18next';
import { emptyDraft, type HabitDraft } from '@/domain/habitForm';
import { initI18n } from '@/i18n';
import { createAppStore } from '@/state/store';
import { createFakeRepository } from '../../../test/fakeRepository';
import type { PlannedNotification } from '../plan';
import { startNotificationSync } from '../sync';

initI18n();
const now = () => new Date(2026, 10, 26, 9, 0, 0);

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
  const stop = startNotificationSync(store, { sync, t, now });
  return { store, sync, stop };
}

const flush = async (ms = 500) => {
  await jest.advanceTimersByTimeAsync(ms);
};

beforeEach(() => jest.useFakeTimers());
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
    const stop = startNotificationSync(store, { sync, t: flaky, now });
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
      jest.spyOn(RNAppState, 'addEventListener').mockImplementation((_type, listener) => {
        changeTo = listener as (status: AppStateStatus) => void;
        return { remove } as unknown as ReturnType<typeof RNAppState.addEventListener>;
      });
    });
    afterEach(() => jest.restoreAllMocks());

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

    it('re-applies an unchanged plan once when the app returns', async () => {
      const { store, sync, stop } = setup();
      store.getState().createHabit(read);
      await flush();
      changeTo('active');
      await flush(200);
      changeTo('active');
      await flush(499);
      expect(sync).toHaveBeenCalledTimes(1);
      await flush(1);
      expect(sync).toHaveBeenCalledTimes(2);
      expect(sync.mock.calls[1][0]).toEqual(sync.mock.calls[0][0]);
      store.getState().acknowledge('x', { levelUpsSeen: 0, finishSeen: false });
      await flush();
      expect(sync).toHaveBeenCalledTimes(2);
      stop();
    });

    it('re-applies after returning even when a sync was still running', async () => {
      const { sync, stop } = setup();
      let finish = () => {};
      sync.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
      await flush();
      changeTo('active');
      await flush();
      finish();
      await flush();
      expect(sync).toHaveBeenCalledTimes(2);
      stop();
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
