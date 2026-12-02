import { createElement, Fragment } from 'react';
import { usePathname } from 'expo-router';
import { act } from '@testing-library/react-native';
import { Linking } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { StoreApi } from 'zustand';
import type { Repository } from '@/data/repository';
import { addDays } from '@/domain/engine/periods';
import { autoShownKey } from '@/state/recapShown';
import { createAppStore, type AppState } from '@/state/store';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { autoOpenYear, isShareLink } from '../autoOpen';
import { RecapStory } from '../RecapStory';
import { useRecapAutoOpen } from '../useRecapAutoOpen';

const mockPush = jest.fn();
let mockPathname = '/';
jest.mock('expo-router', () => ({
  router: { push: (url: string) => mockPush(url) },
  usePathname: () =>
    jest.requireActual<typeof import('react')>('react').useSyncExternalStore(
      (notify: () => void) => {
        mockPathListeners.add(notify);
        return () => mockPathListeners.delete(notify);
      },
      () => mockPathname,
    ),
}));
const mockPathListeners = new Set<() => void>();

const mockBuildRecap = jest.fn();
jest.mock('@/domain/recap', () => {
  const actual = jest.requireActual<typeof import('@/domain/recap')>('@/domain/recap');
  return {
    ...actual,
    buildRecap: (...args: Parameters<typeof actual.buildRecap>) => {
      mockBuildRecap();
      return actual.buildRecap(...args);
    },
  };
});

let now = new Date(2026, 11, 28, 9, 0, 0);
const clock = { now: () => now };

/** A daily habit created Jan 5, 2026, logged on `days` days from then. */
function setup(days = 40): { repo: Repository; store: StoreApi<AppState> } {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ createdOn: '2026-01-05' }),
    makeRevision({ effectiveFrom: '2026-01-05' }),
    null,
  );
  for (let i = 0; i < days; i++) repo.addLog(makeLog(addDays('2026-01-05', i), 30));
  const store = createAppStore(repo, clock);
  store.getState().init();
  return { repo, store };
}

function Probe(p: { store: StoreApi<AppState>; repo: Repository }) {
  useRecapAutoOpen(p.store, p.repo);
  return null;
}

async function mount(store: StoreApi<AppState>, repo: Repository) {
  await renderWithProviders(createElement(Probe, { store, repo }), { store });
  // Let getInitialURL resolve, then run the deferred push.
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });
}

let initialURL: string | null = null;
beforeEach(() => {
  jest.useFakeTimers();
  mockPush.mockReset();
  mockPathname = '/';
  now = new Date(2026, 11, 28, 9, 0, 0);
  initialURL = null;
  jest.spyOn(Linking, 'getInitialURL').mockImplementation(async () => initialURL);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('autoOpenYear', () => {
  it('opens the closing year from Dec 26 to Jan 31', () => {
    expect(autoOpenYear('2026-12-25')).toBeNull();
    expect(autoOpenYear('2026-12-26')).toBe(2026);
    expect(autoOpenYear('2026-12-31')).toBe(2026);
    expect(autoOpenYear('2027-01-01')).toBe(2026);
    expect(autoOpenYear('2027-01-31')).toBe(2026);
    expect(autoOpenYear('2027-02-01')).toBeNull();
    expect(autoOpenYear('2026-06-15')).toBeNull();
  });

  it('knows a share link from other start links', () => {
    expect(isShareLink('badhabits://share?h=abc')).toBe(true);
    expect(isShareLink('badhabits:///share?h=abc')).toBe(true);
    expect(isShareLink('badhabits://')).toBe(false);
    expect(isShareLink('badhabits://recap/2026')).toBe(false);
    expect(
      isShareLink('badhabits://expo-development-client/?url=http%3A%2F%2F10.0.0.2%3A8081'),
    ).toBe(false);
    expect(isShareLink('exp+bad-habits://expo-development-client/?url=x')).toBe(false);
  });

  it('names the key per year', () => {
    expect(autoShownKey(2026)).toBe('recap.autoShown.2026');
  });
});

describe('useRecapAutoOpen', () => {
  it('auto-opens once and marks shown when opened, not when finished', async () => {
    const { repo, store } = setup();
    const keyAtPush: unknown[] = [];
    mockPush.mockImplementation(() => keyAtPush.push(repo.getSetting(autoShownKey(2026))));
    await mount(store, repo);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/recap/2026');
    expect(keyAtPush).toEqual([true]);

    await mount(store, repo);
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('does not auto-open over a share link', async () => {
    initialURL = 'badhabits://share?h=eyJ2IjoxfQ';
    const { repo, store } = setup();
    await mount(store, repo);
    expect(mockPush).not.toHaveBeenCalled();
    expect(repo.getSetting(autoShownKey(2026))).toBeUndefined();
  });

  it('still auto-opens when the dev client passes a start URL', async () => {
    initialURL = 'exp+bad-habits://expo-development-client/?url=http%3A%2F%2F10.0.0.2%3A8081';
    const { repo, store } = setup();
    await mount(store, repo);
    expect(mockPush).toHaveBeenCalledWith('/recap/2026');
  });

  it('pushes only after the navigator has had a turn to mount', async () => {
    const { repo, store } = setup();
    await renderWithProviders(createElement(Probe, { store, repo }), { store });
    await act(async () => undefined);
    expect(mockPush).not.toHaveBeenCalled();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('does not auto-open over a notification tap', async () => {
    jest
      .mocked(Notifications.getLastNotificationResponse)
      .mockReturnValueOnce({} as Notifications.NotificationResponse);
    const { repo, store } = setup();
    await mount(store, repo);
    expect(mockPush).not.toHaveBeenCalled();
    expect(repo.getSetting(autoShownKey(2026))).toBeUndefined();
  });

  /** Moves the clock to Dec 26 and lets the store notice, as on a foreground or at midnight. */
  async function rollOverToDec26(store: StoreApi<AppState>) {
    now = new Date(2026, 11, 26, 0, 0, 5);
    await act(async () => store.getState().refreshToday());
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
  }

  it('auto-opens when the day rolls over into Dec 26 while the app is open', async () => {
    now = new Date(2026, 11, 25, 23, 0, 0);
    const { repo, store } = setup();
    await mount(store, repo);
    expect(mockPush).not.toHaveBeenCalled();

    await rollOverToDec26(store);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/recap/2026');
    expect(repo.getSetting(autoShownKey(2026))).toBe(true);
  });

  it('does not push over a non-tab screen on a re-check', async () => {
    now = new Date(2026, 11, 25, 23, 0, 0);
    const { repo, store } = setup();
    await mount(store, repo);
    mockPathname = '/habit/habit-1';

    await rollOverToDec26(store);
    expect(mockPush).not.toHaveBeenCalled();
    expect(repo.getSetting(autoShownKey(2026))).toBeUndefined();
  });

  it('re-checks over every tab screen', async () => {
    now = new Date(2026, 11, 25, 23, 0, 0);
    const { repo, store } = setup();
    await mount(store, repo);
    mockPathname = '/settings';

    await rollOverToDec26(store);
    expect(mockPush).toHaveBeenCalledWith('/recap/2026');
  });

  it('keeps the launch skips to launch only', async () => {
    // A share link opened the app on Dec 25; the later rollover still opens the review.
    initialURL = 'badhabits://share?h=eyJ2IjoxfQ';
    now = new Date(2026, 11, 25, 23, 0, 0);
    const { repo, store } = setup();
    await mount(store, repo);

    await rollOverToDec26(store);
    expect(mockPush).toHaveBeenCalledWith('/recap/2026');
  });

  it('does not auto-open a year without a recap', async () => {
    const { repo, store } = setup(13);
    await mount(store, repo);
    expect(mockPush).not.toHaveBeenCalled();
    expect(repo.getSetting(autoShownKey(2026))).toBeUndefined();
  });

  describe('when the person comes back to a tab', () => {
    /** The route changes and the deferred push, if any, runs. */
    async function goTo(path: string) {
      await act(async () => {
        mockPathname = path;
        mockPathListeners.forEach((notify) => notify());
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(0);
      });
    }

    const byNotification = () =>
      jest
        .mocked(Notifications.getLastNotificationResponse)
        .mockReturnValueOnce({} as Notifications.NotificationResponse);

    it('opens when the person returns to a tab that day', async () => {
      now = new Date(2026, 11, 25, 23, 0, 0);
      const { repo, store } = setup();
      await mount(store, repo);
      await goTo('/habit/x');
      await rollOverToDec26(store);
      await goTo('/habit/x/edit');
      expect(mockPush).not.toHaveBeenCalled();
      expect(repo.getSetting(autoShownKey(2026))).toBeUndefined();

      await goTo('/');
      expect(mockPush).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledWith('/recap/2026');
      expect(repo.getSetting(autoShownKey(2026))).toBe(true);
    });

    it('switching tabs never opens it twice', async () => {
      byNotification();
      const { repo, store } = setup();
      await mount(store, repo);
      for (const path of ['/completed', '/settings', '/', '/completed']) await goTo(path);
      expect(mockPush).toHaveBeenCalledTimes(1);
    });

    it('launch by a notification opens nothing until the person comes back to a tab', async () => {
      byNotification();
      const { repo, store } = setup();
      await mount(store, repo);
      // The tap's own screen is pushed over Today.
      await goTo('/habit/x');
      expect(mockPush).not.toHaveBeenCalled();
      await goTo('/');
      expect(mockPush).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['over Today', '/'],
      ['as the first route', '/share'],
    ])(
      'launch by a share link %s opens nothing until the person comes back to a tab',
      async (_name, first) => {
        initialURL = 'badhabits://share?h=eyJ2IjoxfQ';
        mockPathname = first;
        const { repo, store } = setup();
        await mount(store, repo);
        await goTo('/share');
        expect(mockPush).not.toHaveBeenCalled();
        await goTo('/');
        expect(mockPush).toHaveBeenCalledTimes(1);
      },
    );

    it('a tab passed through while the launch route settles does not count', async () => {
      initialURL = 'badhabits://share?h=eyJ2IjoxfQ';
      mockPathname = '';
      const { repo, store } = setup();
      await mount(store, repo);
      for (const path of ['/', '/share']) {
        await act(async () => {
          mockPathname = path;
          mockPathListeners.forEach((notify) => notify());
        });
      }
      await act(async () => {
        await jest.advanceTimersByTimeAsync(0);
      });
      expect(mockPush).not.toHaveBeenCalled();
      expect(repo.getSetting(autoShownKey(2026))).toBeUndefined();
    });

    it('a year without a review opens nothing', async () => {
      byNotification();
      const { repo, store } = setup(13);
      await mount(store, repo);
      await goTo('/habit/x');
      await goTo('/');
      expect(mockPush).not.toHaveBeenCalled();
      expect(repo.getSetting(autoShownKey(2026))).toBeUndefined();
    });

    it("closing the review doesn't reopen it", async () => {
      byNotification();
      const { repo, store } = setup();
      await mount(store, repo);
      await goTo('/habit/x');
      await goTo('/');
      expect(mockPush).toHaveBeenCalledTimes(1);
      await goTo('/recap/2026');
      await goTo('/');
      await goTo('/settings');
      expect(mockPush).toHaveBeenCalledTimes(1);
    });

    /** The app: the check, and the story while its route is open, by hand or by itself. */
    function App(p: { store: StoreApi<AppState>; repo: Repository }) {
      const year = /^\/recap\/(\d{4})$/.exec(usePathname())?.[1];
      return createElement(
        Fragment,
        null,
        createElement(Probe, p),
        year ? createElement(RecapStory, { year: Number(year), onClose: () => undefined }) : null,
      );
    }

    it("closing a review opened by hand doesn't open it again", async () => {
      // Nothing to review at launch; then a backup is restored on Settings.
      const { repo, store } = setup(0);
      mockPathname = '/settings';
      await renderWithProviders(createElement(App, { store, repo }), { store });
      await goTo('/settings');
      for (let i = 0; i < 40; i++) repo.addLog(makeLog(addDays('2026-01-05', i), 30));
      await act(async () => store.getState().init());

      await goTo('/recap/2026');
      expect(repo.getSetting(autoShownKey(2026))).toBe(true);
      await goTo('/settings');
      await goTo('/');
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('a review opened by hand before the first check is not opened at the next launch', async () => {
      const { repo, store } = setup();
      const story = await renderWithProviders(
        createElement(RecapStory, { year: 2026, onClose: () => undefined }),
        { store },
      );
      await act(async () => undefined);
      await story.unmount();
      await mount(store, repo);
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('a push that goes nowhere is not tried again', async () => {
      // The launch push is lost: the path never changes.
      const { repo, store } = setup();
      await mount(store, repo);
      expect(mockPush).toHaveBeenCalledTimes(1);
      await goTo('/habit/x');
      await goTo('/');
      expect(mockPush).toHaveBeenCalledTimes(1);
    });

    it('builds the recap only when a review could open', async () => {
      byNotification();
      const { repo, store } = setup();
      await mount(store, repo);
      mockBuildRecap.mockClear();
      await goTo('/habit/x');
      expect(mockBuildRecap).not.toHaveBeenCalled();
      await goTo('/');
      expect(mockBuildRecap).toHaveBeenCalledTimes(1);
      // Already shown.
      await goTo('/settings');
      expect(mockBuildRecap).toHaveBeenCalledTimes(1);

      // Out of season.
      now = new Date(2026, 5, 15, 9, 0, 0);
      const june = setup();
      await mount(june.store, june.repo);
      await goTo('/completed');
      expect(mockBuildRecap).toHaveBeenCalledTimes(1);
    });
  });
});
