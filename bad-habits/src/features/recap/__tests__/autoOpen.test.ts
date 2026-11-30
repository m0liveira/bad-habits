import { createElement } from 'react';
import { act } from '@testing-library/react-native';
import { Linking } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { StoreApi } from 'zustand';
import type { Repository } from '@/data/repository';
import { addDays } from '@/domain/engine/periods';
import { createAppStore, type AppState } from '@/state/store';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { autoOpenYear, autoShownKey, isShareLink } from '../autoOpen';
import { useRecapAutoOpen } from '../useRecapAutoOpen';

const mockPush = jest.fn();
let mockPathname = '/';
jest.mock('expo-router', () => ({
  router: { push: (url: string) => mockPush(url) },
  usePathname: () => mockPathname,
}));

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
});
