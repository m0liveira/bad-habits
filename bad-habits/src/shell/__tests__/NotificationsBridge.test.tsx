import { act } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { createAppStore } from '@/state/store';
import { makeHabit, makeRevision } from '../../../test/factories';
import { createFakeRepository } from '../../../test/fakeRepository';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { ASKED_KEY } from '@/notifications/firstLaunch';
import { NotificationsBridge } from '../NotificationsBridge';

const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockPathname = '/';
jest.mock('expo-router', () => ({
  router: {
    push: (url: string) => mockPush(url),
    replace: (url: string) => mockReplace(url),
  },
  usePathname: () => mockPathname,
}));

let mockFirstRun = false;
jest.mock('@/features/onboarding/OnboardingLaunch', () => ({
  useOnboardingFirstRun: () => mockFirstRun,
}));

const mocked = jest.mocked(Notifications);

function setup() {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'push', name: 'Push-ups', measure: 'count', createdOn: '2026-11-20' }),
    makeRevision({ habitId: 'push', effectiveFrom: '2026-11-20' }),
    null,
  );
  const store = createAppStore(repo, { now: () => new Date() });
  store.getState().init();
  return { repo, store };
}

const response = (actionIdentifier: string, data: Record<string, unknown>, date = 1) =>
  ({
    actionIdentifier,
    notification: { date, request: { identifier: 'reminder:push:4', content: { data } } },
  }) as unknown as Notifications.NotificationResponse;

beforeEach(() => {
  jest.clearAllMocks();
  mockFirstRun = false;
  mockPathname = '/';
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

async function renderBridge() {
  const { repo, store } = setup();
  await renderWithProviders(<NotificationsBridge store={store} repo={repo} />, { store });
  const listener = mocked.addNotificationResponseReceivedListener.mock.calls[0][0];
  return { repo, store, listener };
}

describe('NotificationsBridge', () => {
  it('registers the log actions and schedules after the debounce', async () => {
    await renderBridge();
    expect(mocked.setNotificationCategoryAsync).toHaveBeenCalledTimes(3);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(500);
    });
    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
  });

  it('asks for notification permission on the first launch only', async () => {
    const { repo } = await renderBridge();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(mocked.getPermissionsAsync).toHaveBeenCalled();
    expect(repo.getSetting(ASKED_KEY)).toBe(true);
  });

  it('waits until onboarding ends on a fresh phone, then asks', async () => {
    mockFirstRun = true;
    const { repo, store } = setup();
    const { rerender } = await renderWithProviders(
      <NotificationsBridge store={store} repo={repo} />,
      { store },
    );
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(mocked.getPermissionsAsync).not.toHaveBeenCalled();
    expect(repo.getSetting(ASKED_KEY)).toBeUndefined();
    // Still scheduling and listening while onboarding shows.
    expect(mocked.addNotificationResponseReceivedListener).toHaveBeenCalledTimes(1);

    mockFirstRun = false;
    await rerender(<NotificationsBridge store={store} repo={repo} />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(mocked.getPermissionsAsync).toHaveBeenCalled();
    expect(repo.getSetting(ASKED_KEY)).toBe(true);
    // Ending onboarding does not set the listeners up again.
    expect(mocked.addNotificationResponseReceivedListener).toHaveBeenCalledTimes(1);
  });

  it('logs a +1 tapped while the app runs and refreshes the store', async () => {
    const { store, listener } = await renderBridge();
    await act(async () => listener(response('plus-one', { habitId: 'push' })));
    expect(store.getState().bundles.push.logs.map((l) => l.value)).toEqual([1]);
    await act(async () => listener(response('plus-one', { habitId: 'push' })));
    expect(store.getState().bundles.push.logs).toHaveLength(1);
  });

  it('opens the linked screen for a plain tap', async () => {
    const { listener } = await renderBridge();
    await act(async () => {
      listener(response(Notifications.DEFAULT_ACTION_IDENTIFIER, { url: '/habit/save?log=1' }));
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(mockPush).toHaveBeenCalledWith('/habit/save?log=1');
  });

  it('replaces instead of stacking a second copy of the open habit', async () => {
    mockPathname = '/habit/save';
    const { listener } = await renderBridge();
    await act(async () => {
      listener(response(Notifications.DEFAULT_ACTION_IDENTIFIER, { url: '/habit/save?log=1' }));
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(mockReplace).toHaveBeenCalledWith('/habit/save?log=1');
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('handles the response that launched the app', async () => {
    mocked.getLastNotificationResponse.mockReturnValueOnce(
      response('plus-one', { habitId: 'push' }, 9),
    );
    const { store } = await renderBridge();
    expect(store.getState().bundles.push.logs).toHaveLength(1);
  });
});
