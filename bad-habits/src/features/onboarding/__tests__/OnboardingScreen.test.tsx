import { useEffect, useState } from 'react';
import { AccessibilityInfo, BackHandler, Dimensions, ScrollView, StyleSheet } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';
import type { Repository } from '@/data/repository';
import { SplashGone } from '@/features/brand/splashGone';
import { AppProviders } from '@/shell/AppProviders';
import { AppStack } from '@/shell/AppStack';
import { initI18n } from '@/i18n';
import type { Clock } from '@/lib/clock';
import { createAppStore, ONBOARDING_SEEN_KEY } from '@/state/store';
import { palettes, space } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { makeHabit, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import TabsLayout from '../../../../app/(tabs)/_layout';
import SettingsRoute from '../../../../app/(tabs)/settings';
import OnboardingRoute from '../../../../app/onboarding';

// expo-router's testing library sets its own Reanimated mock when it loads, so reduced motion is
// switched on at `useMotion`, the app's one reader of it.
const mockReduced = jest.fn(() => false);
jest.mock('@/ui/motion', () => {
  const actual = jest.requireActual('@/ui/motion');
  return {
    ...actual,
    useMotion: () =>
      mockReduced() ? { ...actual.useMotion(), reduced: true } : actual.useMotion(),
  };
});

// Each page's art, as drawn, with a note of whether it was told it is the current page.
const mockArtActive: boolean[] = [];
/** Whether each art was told the last page change slides (Next, Back) rather than was swiped. */
const mockArtHold: (boolean | undefined)[] = [];
jest.mock('../pages', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const actual = jest.requireActual<typeof import('../pages')>('../pages');
  return {
    ...actual,
    PAGES: actual.PAGES.map((p, i) => ({
      ...p,
      Art: (props: { active: boolean; hold?: boolean }) => {
        mockArtActive[i] = props.active;
        mockArtHold[i] = props.hold;
        return React.createElement(p.Art, props);
      },
    })),
  };
});

const clock: Clock = { now: () => new Date(2026, 11, 2, 9, 0, 0) };

const TITLES = [
  'Small steps, every day.',
  'Start smaller than your goal.',
  'Missing a day is fine.',
  'Know why it matters.',
];

function HomeStub() {
  return <Text>Home stub</Text>;
}
function FormStub() {
  return <Text>Form stub</Text>;
}
function Stub() {
  return null;
}

/** Android's Back: the newest listener first, as React Native calls them; false closes the app. */
let backHandlers: (() => boolean | null | undefined)[] = [];
function pressBack(): boolean {
  for (const h of [...backHandlers].reverse()) if (h()) return true;
  return false;
}

let repo: Repository;
/** `end()` ends the splash in a test opened with `splashGone: false`. */
const splash = { end: () => {} };

async function open(opts: {
  mode: 'first' | 'replay';
  habits?: boolean;
  seen?: boolean;
  /** Replay: stay on Settings instead of pressing How Bad Habits works. */
  stay?: boolean;
  /** The app's root provides the splash as still showing (a first run, under the splash). */
  splashGone?: boolean;
}) {
  initI18n();
  repo = createFakeRepository();
  if (opts.habits) repo.createHabit(makeHabit({ id: 'h' }), makeRevision({ habitId: 'h' }), null);
  if (opts.seen) repo.setSetting(ONBOARDING_SEEN_KEY, true);
  const store = createAppStore(repo, clock);
  store.getState().init();
  const Root =
    opts.splashGone === undefined
      ? () => (
          <AppProviders store={store}>
            <AppStack />
          </AppProviders>
        )
      : () => {
          const [gone, setGone] = useState(opts.splashGone!);
          useEffect(() => {
            splash.end = () => setGone(true);
          }, []);
          return (
            <AppProviders store={store}>
              <SplashGone.Provider value={gone}>
                <AppStack />
              </SplashGone.Provider>
            </AppProviders>
          );
        };
  await renderRouter(
    {
      _layout: Root,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/index': HomeStub,
      '(tabs)/settings': SettingsRoute,
      // Declared by the tabs and AppStack; stubs keep the router from warning about them.
      '(tabs)/completed': Stub,
      'habit/new': FormStub,
      'habit/[id]/edit': Stub,
      'habit/[id]/finish': Stub,
      share: Stub,
      'recap/[year]': Stub,
      onboarding: OnboardingRoute,
    },
    { initialUrl: opts.mode === 'first' ? '/onboarding?mode=first' : '/settings' },
  );
  if (opts.mode === 'replay' && !opts.stay) {
    await fireEvent.press(screen.getByRole('button', { name: 'How Bad Habits works' }));
  }
  return store;
}

const seenSaved = () => repo.getSetting(ONBOARDING_SEEN_KEY);
const hidden = { includeHiddenElements: true };
const page = (i: number) => screen.getByTestId(`onboarding-page-${i}`, hidden);
const shown = (i: number) =>
  !screen.getByTestId(`onboarding-slot-${i}`, hidden).props.accessibilityElementsHidden;
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

async function nextTo(target: number) {
  for (let i = 0; i < target; i++) await press('Next');
}

async function swipeTo(i: number) {
  const width = Dimensions.get('window').width;
  await fireEvent(screen.getByTestId('onboarding-pager'), 'momentumScrollEnd', {
    nativeEvent: { contentOffset: { x: i * width, y: 0 } },
  });
}

describe('OnboardingScreen', () => {
  let scrollTo: jest.SpyInstance;
  let announce: jest.SpyInstance;
  beforeEach(() => {
    mockReduced.mockReturnValue(false);
    backHandlers = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_name, handler) => {
      const h = handler as () => boolean;
      backHandlers.push(h);
      return { remove: () => (backHandlers = backHandlers.filter((x) => x !== h)) };
    });
    scrollTo = jest.spyOn(ScrollView.prototype as never, 'scrollTo' as never);
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  });
  afterEach(() => jest.restoreAllMocks());

  it('shows the four pages in order, the first one current', async () => {
    await open({ mode: 'first' });
    TITLES.forEach((title, i) => expect(within(page(i)).getByText(title, hidden)).toBeTruthy());
    expect([0, 1, 2, 3].map(shown)).toEqual([true, false, false, false]);
    expect(screen.getByTestId('onboarding-dots', hidden).props.accessibilityLabel).toBe(
      'Page 1 of 4',
    );
    expect(router.canGoBack()).toBe(false);
  });

  it('Next moves to the next page and the dots read where you are', async () => {
    await open({ mode: 'first' });
    await press('Next');
    expect([0, 1, 2, 3].map(shown)).toEqual([false, true, false, false]);
    expect(screen.getByTestId('onboarding-dots', hidden).props.accessibilityLabel).toBe(
      'Page 2 of 4',
    );
    expect(announce).toHaveBeenCalledWith('Page 2 of 4');
    const width = Dimensions.get('window').width;
    expect(scrollTo).toHaveBeenLastCalledWith({ x: width, animated: true });
  });

  it('a swipe moves too', async () => {
    await open({ mode: 'first' });
    await swipeTo(2);
    expect([0, 1, 2, 3].map(shown)).toEqual([false, false, true, false]);
    expect(announce).toHaveBeenCalledWith('Page 3 of 4');
    await swipeTo(1);
    expect(shown(1)).toBe(true);
  });

  it('with reduced motion pages change without animating', async () => {
    mockReduced.mockReturnValue(true);
    await open({ mode: 'first' });
    await press('Next');
    const width = Dimensions.get('window').width;
    expect(scrollTo).toHaveBeenLastCalledWith({ x: width, animated: false });
  });

  it("tells each page's art whether it is the current page, on Next, Back and swipes", async () => {
    await open({ mode: 'first' });
    expect(mockArtActive).toEqual([true, false, false, false]);
    await press('Next');
    expect(mockArtActive).toEqual([false, true, false, false]);
    await swipeTo(3);
    expect(mockArtActive).toEqual([false, false, false, true]);
    await act(async () => {
      pressBack();
    });
    expect(mockArtActive).toEqual([false, false, true, false]);
    // Swiping back to a page it has left plays it again (the art replays on turning current).
    await swipeTo(0);
    expect(mockArtActive).toEqual([true, false, false, false]);
  });

  it('a page left by Next or Back holds its picture while it slides away; one left by a swipe does not', async () => {
    await open({ mode: 'first' });
    await press('Next');
    expect(mockArtHold[0]).toBe(true);
    await swipeTo(2);
    // The swipe has already taken page 2 off screen.
    expect(mockArtHold[1]).toBe(false);
    await act(async () => {
      pressBack();
    });
    expect(mockArtHold[2]).toBe(true);
    await swipeTo(0);
    expect(mockArtHold[1]).toBe(false);
  });

  it('the words ease in on the current page; other pages wait at their start', async () => {
    await open({ mode: 'first' });
    for (const i of [1, 2, 3]) {
      const words = StyleSheet.flatten(
        screen.getByTestId(`onboarding-words-${i}`, hidden).props.style,
      );
      expect(words.opacity).toBe(0);
    }
    const timing = jest.spyOn(Reanimated, 'withTiming');
    await press('Next');
    expect(timing.mock.calls.some(([to]) => to === 1)).toBe(true);
  });

  it('on a first run, page 1 waits for the splash to go before it plays', async () => {
    await open({ mode: 'first', splashGone: false });
    // Still the current page for screen readers.
    expect([0, 1, 2, 3].map(shown)).toEqual([true, false, false, false]);
    expect(mockArtActive).toEqual([false, false, false, false]);
    for (const i of [0, 1, 2, 3]) {
      const words = StyleSheet.flatten(
        screen.getByTestId(`onboarding-words-${i}`, hidden).props.style,
      );
      expect(words.opacity).toBe(0);
    }
    const timing = jest.spyOn(Reanimated, 'withTiming');
    await act(async () => splash.end());
    expect(mockArtActive).toEqual([true, false, false, false]);
    expect(timing.mock.calls.some(([to]) => to === 1)).toBe(true);
  });

  it('the current dot slides (and stretches) to the new page', async () => {
    await open({ mode: 'first' });
    const timing = jest.spyOn(Reanimated, 'withTiming');
    await press('Next');
    // One slot along: the dots' pitch is the token `2xl`.
    expect(timing).toHaveBeenCalledWith(space['2xl'], expect.anything());
    const dot = StyleSheet.flatten(
      screen.getByTestId('onboarding-dot-current', hidden).props.style,
    );
    // Longer than the others as well as in `primary`.
    expect(dot.backgroundColor).toBe(palettes.light.primary);
    expect(dot.width).toBeGreaterThan(space.sm);
  });

  it('with reduced motion nothing animates: art, words and dots are final at once', async () => {
    mockReduced.mockReturnValue(true);
    const timing = jest.spyOn(Reanimated, 'withTiming');
    const delay = jest.spyOn(Reanimated, 'withDelay');
    await open({ mode: 'first' });
    for (const i of [0, 1, 2, 3]) {
      const words = StyleSheet.flatten(
        screen.getByTestId(`onboarding-words-${i}`, hidden).props.style,
      );
      expect(words.opacity).toBe(1);
    }
    await press('Next');
    await swipeTo(3);
    expect(timing).not.toHaveBeenCalled();
    expect(delay).not.toHaveBeenCalled();
  });

  it.each([0, 1, 2, 3])('Skip on page %i marks it seen and goes to Today', async (i) => {
    await open({ mode: 'first' });
    await nextTo(i);
    await press('Skip');
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Home stub')).toBeTruthy();
    expect(seenSaved()).toBe(true);
    expect(router.canGoBack()).toBe(false);
  });

  it('Back on the first page goes to Today and marks it seen, instead of closing the app', async () => {
    await open({ mode: 'first' });
    let handled = false;
    await act(async () => {
      handled = pressBack();
    });
    expect(handled).toBe(true);
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Home stub')).toBeTruthy();
    expect(seenSaved()).toBe(true);
  });

  it('Back on a later page goes to the previous page', async () => {
    await open({ mode: 'first' });
    await nextTo(2);
    await act(async () => {
      pressBack();
    });
    expect(screen).toHavePathname('/onboarding');
    expect(shown(1)).toBe(true);
    expect(seenSaved()).toBeUndefined();
  });

  it('Add your first habit marks it seen and opens the form over Today', async () => {
    await open({ mode: 'first' });
    await nextTo(3);
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    await press('Add your first habit');
    expect(seenSaved()).toBe(true);
    expect(screen).toHavePathname('/habit/new');
    expect(screen.getByText('Form stub')).toBeTruthy();
    // Leaving the form without saving lands on Today, the root.
    await act(async () => router.back());
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Home stub')).toBeTruthy();
    expect(router.canGoBack()).toBe(false);
  });

  it('Not now marks it seen and goes to Today', async () => {
    await open({ mode: 'first' });
    await nextTo(3);
    await press('Not now');
    expect(screen).toHavePathname('/');
    expect(seenSaved()).toBe(true);
  });

  it('a double press acts once', async () => {
    await open({ mode: 'first' });
    await nextTo(3);
    const setSetting = jest.spyOn(repo, 'setSetting');
    const button = screen.getByRole('button', { name: 'Add your first habit' });
    // Two taps in the same frame, before the screen has gone: the host's click handler is what
    // both taps reach.
    await act(async () => {
      button.props.onClick({});
      button.props.onClick({});
    });
    expect(setSetting.mock.calls.filter(([key]) => key === ONBOARDING_SEEN_KEY)).toHaveLength(1);
    expect(screen).toHavePathname('/habit/new');
    await act(async () => router.back());
    expect(screen).toHavePathname('/');
    expect(router.canGoBack()).toBe(false);
  });

  it('killed before finishing, it is still unseen', async () => {
    await open({ mode: 'first' });
    await nextTo(2);
    await screen.unmount();
    expect(seenSaved()).toBeUndefined();
  });

  it('each page is one accessible stop with its title, body and position, the picture hidden', async () => {
    await open({ mode: 'first' });
    const first = page(0);
    expect(first.props.accessible).toBe(true);
    // The position is read on page 1 too, where no change announces it.
    expect(first.props.accessibilityLabel).toBe(
      'Small steps, every day. Bad Habits helps you change gradually, one small step at a time. Page 1 of 4',
    );
    for (let i = 0; i < 4; i++) {
      expect(page(i).props.accessible).toBe(true);
      expect(page(i).props.accessibilityLabel).toContain(TITLES[i]);
      expect(page(i).props.accessibilityLabel).toMatch(new RegExp(`Page ${i + 1} of 4$`));
      expect(
        screen.getByTestId(`onboarding-art-${i}`, hidden).props.importantForAccessibility,
      ).toBe('no-hide-descendants');
    }
    // The dots are not a stop of their own.
    expect(screen.getByTestId('onboarding-dots', hidden).props.importantForAccessibility).toBe(
      'no-hide-descendants',
    );
  });

  it('large text scrolls within the page and the buttons stay outside it', async () => {
    await open({ mode: 'first' });
    const pager = screen.getByTestId('onboarding-pager');
    for (let i = 0; i < 4; i++) {
      const scroll = screen.getByTestId(`onboarding-page-scroll-${i}`, hidden);
      expect(within(scroll).getByTestId(`onboarding-page-${i}`, hidden)).toBeTruthy();
      expect(scroll.props.horizontal).toBeFalsy();
    }
    expect(within(pager).queryByRole('button', { name: 'Next' })).toBeNull();
    expect(within(pager).queryByRole('button', { name: 'Skip' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
  });

  describe('replayed from Settings', () => {
    it('Skip goes back to Settings and does not change seen', async () => {
      await open({ mode: 'replay', habits: true, seen: true });
      expect(screen).toHavePathname('/onboarding');
      await nextTo(1);
      const setSetting = jest.spyOn(repo, 'setSetting');
      await press('Skip');
      expect(screen).toHavePathname('/settings');
      expect(setSetting).not.toHaveBeenCalledWith(ONBOARDING_SEEN_KEY, expect.anything());
    });

    it('a double tap on How Bad Habits works opens it once', async () => {
      await open({ mode: 'replay', habits: true, seen: true, stay: true });
      const button = screen.getByRole('button', { name: 'How Bad Habits works' });
      // Two taps in the same frame, before the modal is up.
      await act(async () => {
        button.props.onClick({});
        button.props.onClick({});
      });
      expect(screen).toHavePathname('/onboarding');
      await press('Skip');
      expect(screen).toHavePathname('/settings');
      // Back on Settings, it opens again.
      await press('How Bad Habits works');
      expect(screen).toHavePathname('/onboarding');
    });

    it('never marks an unseen phone seen', async () => {
      await open({ mode: 'replay' });
      await nextTo(3);
      await press('Not now');
      expect(screen).toHavePathname('/settings');
      expect(seenSaved()).toBeUndefined();
    });

    it('Back on the first page goes back to Settings', async () => {
      await open({ mode: 'replay', habits: true, seen: true });
      await act(async () => {
        pressBack();
      });
      expect(screen).toHavePathname('/settings');
    });

    it('with habits the last page shows Done, back to Settings', async () => {
      await open({ mode: 'replay', habits: true, seen: true });
      await nextTo(3);
      expect(screen.queryByRole('button', { name: 'Add your first habit' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Not now' })).toBeNull();
      await press('Done');
      expect(screen).toHavePathname('/settings');
    });

    it('with no habits Add opens the form, which ends back on Settings', async () => {
      await open({ mode: 'replay', seen: true });
      await nextTo(3);
      await press('Add your first habit');
      expect(screen).toHavePathname('/habit/new');
      await act(async () => router.back());
      expect(screen).toHavePathname('/settings');
    });
  });
});
