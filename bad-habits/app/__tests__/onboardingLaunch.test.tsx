import { useEffect } from 'react';
import { Linking } from 'react-native';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import * as Notifications from 'expo-notifications';
import type { Repository } from '@/data/repository';
import { forgetLaunchSource } from '@/features/brand/launchSource';
import { resetSplashOverlay, SPLASH_TIMING } from '@/features/brand/SplashOverlay';
import { ONBOARDING_SEEN_KEY } from '@/state/store';
import { Text } from '@/ui/Text';
import { makeHabit, makeRevision } from '../../test/factories';
import { createFakeRepository } from '../../test/fakeRepository';
import RootLayout from '../_layout';
import TabsLayout from '../(tabs)/_layout';
import HomeScreen from '../(tabs)/index';
import OnboardingRoute from '../onboarding';

jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(async () => {}),
  preventAutoHideAsync: jest.fn(async () => {}),
  setOptions: jest.fn(),
}));
jest.mock('expo', () => ({ ...jest.requireActual('expo'), isRunningInExpoGo: () => false }));
jest.mock('@/data/client', () => ({
  db: {},
  useDbMigrations: () => ({ success: true }),
}));
let mockRepo: Repository;
jest.mock('@/data/repository', () => ({ createRepository: () => mockRepo }));
jest.mock('@/theme/fonts', () => ({
  ...jest.requireActual('@/theme/fonts'),
  useAppFonts: () => ({ loaded: true, error: null }),
}));
jest.mock('@/shell/NotificationsBridge', () => ({ NotificationsBridge: () => null }));
jest.mock('@/shell/RecapAutoOpen', () => ({ RecapAutoOpen: () => null }));

const lastResponse = Notifications.getLastNotificationResponse as jest.Mock;
const homeMounts = jest.fn();

function CountedHome() {
  useEffect(() => {
    homeMounts();
  }, []);
  return <HomeScreen />;
}

function SharedHabitStub() {
  return <Text>Shared habit</Text>;
}

function FormStub() {
  return <Text>Form stub</Text>;
}

interface Launch {
  habits?: number;
  seen?: boolean;
  notification?: boolean;
  url?: string | null;
  /** The route expo-router opens first (a link's path). */
  route?: string;
  /** The launch check never answers. */
  stuck?: boolean;
  /** Saving `onboarding.seen` fails, as on a full disk. */
  failSeenWrite?: boolean;
  /** The phone's storage from an earlier run (a cold start of the same install). */
  repo?: Repository;
}

async function launch(opts: Launch = {}) {
  mockRepo = opts.repo ?? createFakeRepository();
  for (let i = 0; i < (opts.habits ?? 0); i++) {
    mockRepo.createHabit(makeHabit({ id: `h${i}` }), makeRevision({ habitId: `h${i}` }), null);
  }
  if (opts.seen) mockRepo.setSetting(ONBOARDING_SEEN_KEY, true);
  if (opts.failSeenWrite) {
    const real = mockRepo.setSetting.bind(mockRepo);
    mockRepo.setSetting = (key, value) => {
      if (key === ONBOARDING_SEEN_KEY) throw new Error('disk full');
      real(key, value);
    };
  }
  lastResponse.mockReturnValue(
    opts.notification ? { actionIdentifier: 'expo.modules.notifications.actions.DEFAULT' } : null,
  );
  const initialUrl = jest.spyOn(Linking, 'getInitialURL');
  if (opts.stuck) initialUrl.mockReturnValue(new Promise(() => {}));
  else initialUrl.mockResolvedValue(opts.url ?? null);
  await renderRouter(
    {
      _layout: RootLayout,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/index': CountedHome,
      onboarding: OnboardingRoute,
      share: SharedHabitStub,
      'habit/new': FormStub,
    },
    opts.route ? { initialUrl: opts.route } : undefined,
  );
  await act(async () => undefined);
}

async function endSplash() {
  await act(async () => {
    jest.advanceTimersByTime(SPLASH_TIMING.total);
  });
}

const seenSaved = () => mockRepo.getSetting(ONBOARDING_SEEN_KEY);

describe('when onboarding shows at launch', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetSplashOverlay();
    forgetLaunchSource();
    homeMounts.mockClear();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('a plain first launch with no habits opens onboarding as the root, with no Today under it', async () => {
    await launch();
    await endSplash();
    expect(screen).toHavePathname('/onboarding');
    expect(screen).toHaveSearchParams({ mode: 'first' });
    expect(homeMounts).not.toHaveBeenCalled();
    expect(screen.queryByText('Today')).toBeNull();
    expect(router.canGoBack()).toBe(false);
    // Remembered as a fresh phone, still unseen.
    expect(seenSaved()).toBe(false);
  });

  it('leaving it marks it seen and replaces it with Today', async () => {
    await launch();
    await endSplash();
    await fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Today')).toBeTruthy();
    expect(seenSaved()).toBe(true);
    expect(router.canGoBack()).toBe(false);
  });

  it('Add your first habit opens the form over a fresh Today, and is not shown again', async () => {
    await launch();
    await endSplash();
    for (let i = 0; i < 3; i++) {
      await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Add your first habit' }));
    expect(screen).toHavePathname('/habit/new');
    expect(seenSaved()).toBe(true);
    await act(async () => router.back());
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Today')).toBeTruthy();
    expect(homeMounts).toHaveBeenCalledTimes(1);
    expect(router.canGoBack()).toBe(false);
  });

  it('a phone with habits shows Today at once and is marked seen silently', async () => {
    // Even a launch check that never answers does not hold the author's phone.
    await launch({ habits: 2, stuck: true });
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Today')).toBeTruthy();
    expect(seenSaved()).toBe(true);
    await endSplash();
    expect(screen).toHavePathname('/');
  });

  it('a phone with habits whose write fails still shows Today and logs it', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await launch({ habits: 1, failSeenWrite: true });
    await endSplash();
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Today')).toBeTruthy();
    // Nothing saved: the next start tries again.
    expect(seenSaved()).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('onboarding'), expect.any(Error));
  });

  it('a launch after it was seen shows Today, even with no habits', async () => {
    await launch({ seen: true });
    await endSplash();
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Today')).toBeTruthy();
  });

  it('a notification tap on a fresh phone shows what was tapped and leaves it unseen', async () => {
    await launch({ notification: true });
    await endSplash();
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Today')).toBeTruthy();
    expect(seenSaved()).toBe(false);
  });

  it('a shared-habit link on a fresh phone opens the link and leaves it unseen', async () => {
    await launch({ url: 'badhabits://share?h=abc', route: '/share?h=abc' });
    await endSplash();
    expect(screen).toHavePathname('/share');
    expect(screen.getByText('Shared habit')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
    expect(seenSaved()).toBe(false);
  });

  it('a fresh phone that saves a shared habit shows onboarding on the next plain launch', async () => {
    await launch({ url: 'badhabits://share?h=abc', route: '/share?h=abc' });
    await endSplash();
    // The shared habit is saved, then the app is closed fully.
    mockRepo.createHabit(makeHabit({ id: 'shared' }), makeRevision({ habitId: 'shared' }), null);
    const repo = mockRepo;
    await screen.unmount();
    resetSplashOverlay();
    forgetLaunchSource();
    homeMounts.mockClear();
    await launch({ repo });
    await endSplash();
    expect(screen).toHavePathname('/onboarding');
    expect(screen).toHaveSearchParams({ mode: 'first' });
    expect(homeMounts).not.toHaveBeenCalled();
    expect(seenSaved()).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
    expect(screen).toHavePathname('/');
    expect(seenSaved()).toBe(true);
  });

  it('a fresh phone opened from a reminder with habits waits for a plain launch', async () => {
    const repo = createFakeRepository();
    repo.setSetting(ONBOARDING_SEEN_KEY, false);
    repo.createHabit(makeHabit({ id: 'h' }), makeRevision({ habitId: 'h' }), null);
    await launch({ repo, notification: true });
    await endSplash();
    expect(screen).toHavePathname('/');
    expect(seenSaved()).toBe(false);
  });

  it('shows nothing until the launch check answers on a fresh phone', async () => {
    await launch({ stuck: true });
    expect(screen.queryByText('Today')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
    expect(homeMounts).not.toHaveBeenCalled();
    // A check that never answers gives up with the splash: Today, still unseen.
    await endSplash();
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Today')).toBeTruthy();
    expect(seenSaved()).toBe(false);
  });
});
