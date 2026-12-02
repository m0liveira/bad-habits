import { AppState, Linking, type AppStateStatus } from 'react-native';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import * as SplashScreen from 'expo-splash-screen';
import { forgetLaunchSource } from '@/features/brand/launchSource';
import { resetSplashOverlay, SPLASH_TIMING } from '@/features/brand/SplashOverlay';
import RootLayout from '../_layout';
import TabsLayout from '../(tabs)/_layout';
import HomeScreen from '../(tabs)/index';

jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(async () => {}),
  preventAutoHideAsync: jest.fn(async () => {}),
  setOptions: jest.fn(),
}));
jest.mock('expo', () => ({ ...jest.requireActual('expo'), isRunningInExpoGo: () => false }));
let mockMigrations: { success: boolean; error?: Error } = { success: true };
jest.mock('@/data/client', () => ({
  db: {},
  useDbMigrations: () => mockMigrations,
}));
jest.mock('@/data/repository', () => {
  const { createFakeRepository } = jest.requireActual('../../test/fakeRepository');
  // Onboarding already seen, so the launch opens on Today (onboardingLaunch.test covers the rest).
  return {
    createRepository: () => {
      const repo = createFakeRepository();
      repo.setSetting('onboarding.seen', true);
      return repo;
    },
  };
});
jest.mock('@/theme/fonts', () => ({
  ...jest.requireActual('@/theme/fonts'),
  useAppFonts: () => ({ loaded: true, error: null }),
}));
jest.mock('@/shell/NotificationsBridge', () => ({ NotificationsBridge: () => null }));
jest.mock('@/shell/RecapAutoOpen', () => ({ RecapAutoOpen: () => null }));

const hidden = { includeHiddenElements: true };
const overlays = () => screen.queryAllByTestId('splash-overlay', hidden);

describe('root layout', () => {
  const listeners: ((s: AppStateStatus) => void)[] = [];

  beforeEach(() => {
    jest.useFakeTimers();
    resetSplashOverlay();
    forgetLaunchSource();
    listeners.length = 0;
    jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(null);
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.push(listener as (s: AppStateStatus) => void);
      return { remove: jest.fn() };
    });
  });
  afterEach(() => {
    mockMigrations = { success: true };
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('over the startup error the splash only holds briefly and crossfades', async () => {
    mockMigrations = { success: false, error: new Error('migration broke') };
    await renderRouter({
      _layout: RootLayout,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/index': HomeScreen,
    });
    await act(async () => undefined);
    expect(screen.getByText('migration broke')).toBeTruthy();
    expect(overlays()).toHaveLength(1);
    await act(async () => {
      jest.advanceTimersByTime(SPLASH_TIMING.reducedTotal);
    });
    expect(overlays()).toHaveLength(0);
  });

  it('shortens the native fade to less than the hand-over the overlay holds', () => {
    expect(SplashScreen.setOptions).toHaveBeenCalledWith({
      duration: SPLASH_TIMING.nativeFade,
      fade: true,
    });
    expect(SPLASH_TIMING.nativeFade).toBeLessThan(SPLASH_TIMING.handOver);
  });

  it('mounts the splash overlay once, over the app, and not again on resume', async () => {
    await renderRouter({
      _layout: RootLayout,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/index': HomeScreen,
    });
    await act(async () => undefined);
    expect(overlays()).toHaveLength(1);
    expect(screen.getByText('Today')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(SPLASH_TIMING.total);
    });
    expect(overlays()).toHaveLength(0);

    await act(async () => {
      for (const l of listeners) l('background');
      for (const l of listeners) l('active');
    });
    await act(async () => {
      jest.advanceTimersByTime(SPLASH_TIMING.total);
    });
    expect(overlays()).toHaveLength(0);
  });
});
