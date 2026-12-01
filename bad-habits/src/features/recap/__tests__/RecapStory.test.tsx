import { act, fireEvent, screen, within } from '@testing-library/react-native';
import * as Sharing from 'expo-sharing';
import { t } from 'i18next';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import type { StoreApi } from 'zustand';
import { addDays } from '@/domain/engine/periods';
import { autoShownKey } from '@/state/recapShown';
import { createAppStore, type AppState } from '@/state/store';
import { radius, size, space } from '@/theme/tokens';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { ADVANCE_MS, RecapStory } from '../RecapStory';

const mockReduced = jest.fn(() => false);
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  useReducedMotion: () => mockReduced(),
}));

const clock = { now: () => new Date(2026, 11, 28, 9, 0, 0) };

/**
 * One daily habit logged every day from Jan 5 to Feb 13, 2026 (40 days shown up). `walk` adds a
 * second habit "Walk", logged 20 days, which gives the story a second top card.
 */
function storeWithYear(opts: { walk?: boolean } = {}): StoreApi<AppState> {
  const repo = createFakeRepository();
  const habit = makeHabit({ createdOn: '2026-01-05' });
  repo.createHabit(habit, makeRevision({ effectiveFrom: '2026-01-05' }), null);
  for (let i = 0; i < 40; i++) repo.addLog(makeLog(addDays('2026-01-05', i), 30));
  if (opts.walk) {
    const walk = makeHabit({ id: 'walk', name: 'Walk', createdOn: '2026-01-05', sortOrder: 1 });
    repo.createHabit(
      walk,
      makeRevision({ id: 'rev-walk', habitId: 'walk', effectiveFrom: '2026-01-05' }),
      null,
    );
    for (let i = 0; i < 20; i++) repo.addLog(makeLog(addDays('2026-01-05', i), 30, 'walk'));
  }
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

const layout = { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 640 } } };

const INTRO = /Your 2026 in habits/;
const DAYS = /days you showed up for at least one habit/;

async function renderStory(opts: { year?: number; walk?: boolean } = {}) {
  const onClose = jest.fn();
  const store = storeWithYear({ walk: opts.walk });
  await renderWithProviders(<RecapStory year={opts.year ?? 2026} onClose={onClose} />, { store });
  // Let the screen reader check settle.
  await act(async () => undefined);
  return { onClose, store };
}

/** Presses forward until the card whose spoken text matches is on screen. */
async function goToCard(text: RegExp, next = 'Next card') {
  for (let i = 0; i < 20 && !screen.queryByLabelText(text); i++) {
    await fireEvent.press(screen.getByLabelText(next));
  }
  expect(screen.getByLabelText(text)).toBeOnTheScreen();
}

const goToLast = () => goToCard(/Bad Habits · 2026/);
const goToLastWithButtons = () => goToCard(/Bad Habits · 2026/, 'Next');

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

let screenReader = false;
beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(captureRef).mockClear();
  jest.mocked(Sharing.shareAsync).mockClear();
  mockReduced.mockReturnValue(false);
  screenReader = false;
  jest
    .spyOn(AccessibilityInfo, 'isScreenReaderEnabled')
    .mockImplementation(async () => screenReader);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('RecapStory', () => {
  it('the recap buttons use the standard button shape', async () => {
    await renderStory();
    await fireEvent.press(screen.getByLabelText('Next card'));
    const style = StyleSheet.flatten(screen.getByLabelText('Share').props.style);
    expect(style.borderRadius).toBe(radius.sm);
  });

  it('advances to the next card after the timer', async () => {
    await renderStory();
    expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
    await advance(ADVANCE_MS - 100);
    expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
    await advance(100);
    expect(screen.getByLabelText(DAYS)).toBeOnTheScreen();
    expect(screen.queryByLabelText(INTRO)).toBeNull();
  });

  it('counts the big number up to its final value', async () => {
    await renderStory();
    await goToCard(DAYS);
    await advance(2000);
    expect(screen.getByText('40')).toBeOnTheScreen();
  });

  it('goes back with a tap on the left and forward on the right', async () => {
    await renderStory();
    await fireEvent.press(screen.getByLabelText('Next card'));
    expect(screen.getByLabelText(DAYS)).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Previous card'));
    expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
    // Back on the first card stays there.
    await fireEvent.press(screen.getByLabelText('Previous card'));
    expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
  });

  it('pauses while held', async () => {
    await renderStory();
    const zone = screen.getByLabelText('Next card');
    await fireEvent(zone, 'pressIn');
    await fireEvent(zone, 'longPress');
    await advance(2 * ADVANCE_MS);
    expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
    await fireEvent(zone, 'pressOut');
    await advance(ADVANCE_MS);
    expect(screen.getByLabelText(DAYS)).toBeOnTheScreen();
  });

  it.each([
    ['Next card', INTRO],
    ['Previous card', DAYS],
  ])('stays on the card when a hold on %s is released', async (label, stays) => {
    await renderStory();
    if (label === 'Previous card') await fireEvent.press(screen.getByLabelText('Next card'));
    // Drive React Native's own Pressability, as a finger would: grant, hold past the
    // long-press delay, release. Only a press without a long press may change the card.
    const zone = screen.getByLabelText(label);
    const touch = { pageX: 10, pageY: 10, locationX: 10, locationY: 10, timestamp: 0 };
    const host = { measure: (cb: (...n: number[]) => void) => cb(0, 0, 100, 100, 0, 0) };
    const event = {
      nativeEvent: { ...touch, touches: [touch], changedTouches: [touch] },
      currentTarget: host,
      target: host,
      persist: () => undefined,
    };
    await fireEvent(zone, 'responderGrant', event);
    await advance(1000);
    await fireEvent(zone, 'responderRelease', event);
    expect(screen.getByLabelText(stays)).toBeOnTheScreen();
  });

  it('never advances on a timer with TalkBack on, and shows Next/Back', async () => {
    screenReader = true;
    await renderStory();
    await advance(3 * ADVANCE_MS);
    expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Next card')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Next'));
    expect(screen.getByLabelText(DAYS)).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
  });

  it('announces the new card to TalkBack after Next or Back', async () => {
    screenReader = true;
    // React Native's jest setup already mocks it, so clear the calls other tests made.
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    await renderStory();
    expect(announce).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Next'));
    expect(announce).toHaveBeenLastCalledWith(expect.stringMatching(DAYS));
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(announce).toHaveBeenLastCalledWith(expect.stringMatching(INTRO));
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('announces nothing without TalkBack', async () => {
    // React Native's jest setup already mocks it, so clear the calls other tests made.
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    await renderStory();
    await fireEvent.press(screen.getByLabelText('Next card'));
    await advance(ADVANCE_MS);
    expect(announce).not.toHaveBeenCalled();
  });

  it('stays on a card when the card list gets shorter', async () => {
    const { store } = await renderStory({ walk: true });
    await goToLast();
    const before = screen.getByLabelText(/^Card \d+ of \d+$/).props.accessibilityLabel as string;
    await act(async () => store.getState().deleteHabit('walk'));
    const total = Number(before.split(' ').pop()) - 1;
    expect(screen.getByLabelText(`Card ${total} of ${total}`)).toBeOnTheScreen();
    // The card is read through its label; its text is hidden from a screen reader.
    expect(screen.getByLabelText(/Bad Habits · 2026/)).toBeOnTheScreen();
  });

  it('never advances on a timer with reduced motion on', async () => {
    mockReduced.mockReturnValue(true);
    await renderStory();
    await advance(3 * ADVANCE_MS);
    expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
    expect(screen.getByLabelText('Next')).toBeOnTheScreen();
    await goToCard(DAYS, 'Next');
    // The number shows its final value straight away.
    expect(screen.getByText('40')).toBeOnTheScreen();
  });

  it('the last card replays from the corner', async () => {
    await renderStory();
    expect(screen.getByLabelText('Close')).toBeOnTheScreen();
    await goToLast();
    // The last card waits instead of moving on.
    await advance(2 * ADVANCE_MS);
    expect(screen.getByLabelText(/Bad Habits · 2026/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Close')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Watch again'));
    expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
    expect(screen.getByLabelText('Close')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Watch again')).toBeNull();
  });

  it('the Watch again button is gone', async () => {
    await renderStory();
    await goToLast();
    expect(screen.getAllByLabelText('Watch again')).toHaveLength(1);
  });

  it('Done and Share are stacked full width on the last card', async () => {
    const { onClose } = await renderStory();
    await goToLast();
    const stack = screen.getByTestId('recap-last-actions');
    expect(StyleSheet.flatten(stack.props.style).flexDirection).not.toBe('row');
    const labels = within(stack)
      .getAllByRole('button')
      .map((b) => b.props.accessibilityLabel);
    expect(labels).toEqual(['Done', 'Share']);
    for (const label of ['Done', 'Share']) {
      expect(StyleSheet.flatten(screen.getByLabelText(label).props.style).alignSelf).toBe(
        'stretch',
      );
    }
    await fireEvent.press(screen.getByLabelText('Done'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('other cards keep their close and share', async () => {
    await renderStory();
    await goToCard(DAYS);
    expect(screen.getByLabelText('Close')).toBeOnTheScreen();
    expect(screen.getByLabelText('Share')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Done')).toBeNull();
    expect(screen.queryByLabelText('Watch again')).toBeNull();
    expect(screen.queryByTestId('recap-last-actions')).toBeNull();
  });

  it.each([
    ['a screen reader', () => (screenReader = true)],
    ['reduced motion', () => mockReduced.mockReturnValue(true)],
  ])('keeps Back reachable on the last card with %s', async (_name, setup) => {
    setup();
    await renderStory();
    await goToLastWithButtons();
    expect(screen.getByLabelText('Done')).toBeOnTheScreen();
    expect(screen.getByLabelText('Share')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(screen.queryByLabelText(/Bad Habits · 2026/)).toBeNull();
    expect(screen.getByLabelText('Next')).toBeOnTheScreen();
  });

  it('announces the first card after Watch again with a screen reader', async () => {
    screenReader = true;
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    await renderStory();
    await goToLastWithButtons();
    await fireEvent.press(screen.getByLabelText('Watch again'));
    expect(announce).toHaveBeenLastCalledWith(expect.stringMatching(INTRO));
  });

  it('Share still sends the last card', async () => {
    await renderStory();
    await goToLast();
    await fireEvent.press(screen.getByLabelText('Share'));
    const frame = screen.getByTestId('recap-share-frame', { includeHiddenElements: true });
    expect(
      within(frame).getByText('Bad Habits · 2026', { includeHiddenElements: true }),
    ).toBeTruthy();
    await fireEvent(frame, 'layout', layout);
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      'file:///cache/recap.png',
      expect.objectContaining({ mimeType: 'image/png' }),
    );
  });

  it('replaying clears a share error and a hold', async () => {
    jest.mocked(captureRef).mockRejectedValueOnce(new Error('capture failed'));
    await renderStory();
    await goToLast();
    await fireEvent.press(screen.getByLabelText('Share'));
    await fireEvent(
      screen.getByTestId('recap-share-frame', { includeHiddenElements: true }),
      'layout',
      layout,
    );
    expect(screen.getByText(t('recap.shareFailed'))).toBeOnTheScreen();
    await fireEvent(screen.getByLabelText('Previous card'), 'pressIn');
    await fireEvent.press(screen.getByLabelText('Watch again'));
    expect(screen.queryByText(t('recap.shareFailed'))).toBeNull();
    // Not held any more: the first card moves on by itself.
    await advance(ADVANCE_MS);
    expect(screen.getByLabelText(DAYS)).toBeOnTheScreen();
  });

  describe('the last card keeps its text clear of the controls', () => {
    const controlsLayout = (height: number) => ({
      nativeEvent: { layout: { x: 0, y: 0, width: 360, height } },
    });
    const scrollStyle = () =>
      StyleSheet.flatten(
        screen.getByTestId('recap-last-scroll', { includeHiddenElements: true }).props
          .contentContainerStyle,
      );
    const cardStyle = () =>
      StyleSheet.flatten(screen.getByLabelText(/Bad Habits · 2026/).props.style);

    it('reserves the top and the bottom controls plus a gap outside the scroll', async () => {
      await renderStory();
      await goToLast();
      const gap = space.md;
      await fireEvent(screen.getByTestId('recap-top-controls'), 'layout', controlsLayout(100));
      await fireEvent(screen.getByTestId('recap-last-actions'), 'layout', controlsLayout(200));
      const before = cardStyle();
      expect(before.paddingTop).toBeGreaterThanOrEqual(100 + gap);
      expect(before.paddingBottom).toBeGreaterThanOrEqual(200 + gap);
      await fireEvent(screen.getByTestId('recap-top-controls'), 'layout', controlsLayout(150));
      await fireEvent(screen.getByTestId('recap-last-actions'), 'layout', controlsLayout(260));
      expect(cardStyle().paddingTop).toBe(before.paddingTop + 50);
      expect(cardStyle().paddingBottom).toBe(before.paddingBottom + 60);
      // The scroll's viewport is what is left between them; its content only centres.
      expect(scrollStyle().justifyContent).toBe('center');
      expect(scrollStyle().flexGrow).toBe(1);
      expect(scrollStyle().paddingTop).toBeUndefined();
      expect(scrollStyle().paddingBottom).toBeUndefined();
    });

    it('is not moved by the height an earlier card reported for the buttons', async () => {
      await renderStory();
      await goToCard(DAYS);
      await fireEvent(screen.getByTestId('recap-bottom-controls'), 'layout', controlsLayout(48));
      await goToLast();
      // Done and Share, until the stack reports its own height.
      expect(cardStyle().paddingBottom).toBe(2 * size.touchMin + space.md + space.xl + space.md);
    });

    it('hides the scroll from a screen reader, the card label reads the text', async () => {
      await renderStory();
      await goToLast();
      expect(
        screen.getByTestId('recap-last-scroll', { includeHiddenElements: true }).props
          .importantForAccessibility,
      ).toBe('no-hide-descendants');
    });

    it('leaves other cards as they were', async () => {
      await renderStory();
      await goToCard(DAYS);
      expect(screen.queryByTestId('recap-last-scroll')).toBeNull();
      const style = StyleSheet.flatten(screen.getByLabelText(DAYS).props.style);
      expect(style).toEqual({
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: space['2xl'],
        gap: space.lg,
      });
    });

    it('drops the right tap area on the last card only', async () => {
      await renderStory();
      expect(screen.getByLabelText('Next card')).toBeOnTheScreen();
      await goToLast();
      expect(screen.queryByLabelText('Next card')).toBeNull();
      expect(screen.getByLabelText('Previous card')).toBeOnTheScreen();
      await fireEvent.press(screen.getByLabelText('Previous card'));
      expect(screen.queryByLabelText(/Bad Habits · 2026/)).toBeNull();
      expect(screen.getByLabelText('Next card')).toBeOnTheScreen();
    });

    it('ignores a vertical drag that starts in the left third of the last card', async () => {
      await renderStory();
      await goToLast();
      const zone = screen.getByLabelText('Previous card');
      await fireEvent(zone, 'pressIn', { nativeEvent: { pageY: 100 } });
      await fireEvent(zone, 'press', { nativeEvent: { pageY: 300 } });
      await fireEvent(zone, 'pressOut', { nativeEvent: { pageY: 300 } });
      expect(screen.getByLabelText(/Bad Habits · 2026/)).toBeOnTheScreen();
      await fireEvent(zone, 'pressIn', { nativeEvent: { pageY: 100 } });
      await fireEvent(zone, 'press', { nativeEvent: { pageY: 104 } });
      expect(screen.queryByLabelText(/Bad Habits · 2026/)).toBeNull();
    });

    it('does not stay held when the card changes under a press', async () => {
      await renderStory();
      const zone = screen.getByLabelText('Next card');
      await fireEvent(zone, 'pressIn');
      await fireEvent.press(zone);
      // The press zone unmounted before its pressOut: the story must still move on.
      await advance(ADVANCE_MS);
      expect(screen.queryByLabelText(DAYS)).toBeNull();
    });

    it('does not change the share image', async () => {
      await renderStory();
      await goToLast();
      await fireEvent.press(screen.getByLabelText('Share'));
      const frame = screen.getByTestId('recap-share-frame', { includeHiddenElements: true });
      expect(
        within(frame).queryByTestId('recap-last-scroll', { includeHiddenElements: true }),
      ).toBeNull();
    });
  });

  it('closes with the close button', async () => {
    const { onClose } = await renderStory();
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shares the card on screen as an image', async () => {
    await renderStory();
    await fireEvent.press(screen.getByLabelText('Next card'));
    await fireEvent.press(screen.getByLabelText('Share'));
    // The share version mounts off-screen, hidden from screen readers; it is captured once laid out.
    expect(screen.queryByTestId('recap-share-frame')).toBeNull();
    const frame = screen.getByTestId('recap-share-frame', { includeHiddenElements: true });
    expect(
      within(frame).getByText('Bad Habits · 2026', { includeHiddenElements: true }),
    ).toBeTruthy();
    await fireEvent(frame, 'layout', layout);
    expect(captureRef).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ format: 'png' }),
    );
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      'file:///cache/recap.png',
      expect.objectContaining({ mimeType: 'image/png' }),
    );
    // Gone once the share is done.
    expect(screen.queryByTestId('recap-share-frame', { includeHiddenElements: true })).toBeNull();
  });

  it('shows a kind message when sharing fails', async () => {
    jest.mocked(captureRef).mockRejectedValueOnce(new Error('capture failed'));
    await renderStory();
    await fireEvent.press(screen.getByLabelText('Share'));
    await fireEvent(
      screen.getByTestId('recap-share-frame', { includeHiddenElements: true }),
      'layout',
      layout,
    );
    expect(screen.getByText(t('recap.shareFailed'))).toBeOnTheScreen();
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
    expect(screen.queryByTestId('recap-share-frame', { includeHiddenElements: true })).toBeNull();
  });

  it('a failed share is logged and says so kindly', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = new Error('no app to share with');
    jest.mocked(Sharing.shareAsync).mockRejectedValueOnce(error);
    await renderStory();
    await fireEvent.press(screen.getByLabelText('Share'));
    await fireEvent(
      screen.getByTestId('recap-share-frame', { includeHiddenElements: true }),
      'layout',
      layout,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('Could not share the card.', error);
    expect(screen.getByText(t('recap.shareFailed'))).toBeOnTheScreen();
    // The story goes on, and Share can be tried again.
    await advance(ADVANCE_MS);
    expect(screen.getByLabelText(DAYS)).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Share'));
    expect(
      screen.getByTestId('recap-share-frame', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
  });

  it('pauses the story while sharing', async () => {
    let finish: () => void = () => undefined;
    jest
      .mocked(Sharing.shareAsync)
      .mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    await renderStory();
    await fireEvent.press(screen.getByLabelText('Share'));
    await fireEvent(
      screen.getByTestId('recap-share-frame', { includeHiddenElements: true }),
      'layout',
      layout,
    );
    await advance(2 * ADVANCE_MS);
    expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
    await act(async () => finish());
    await advance(ADVANCE_MS);
    expect(screen.getByLabelText(DAYS)).toBeOnTheScreen();
  });

  it('previews the year so far before it opens', async () => {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ createdOn: '2026-11-26' }),
      makeRevision({ effectiveFrom: '2026-11-26' }),
      null,
    );
    for (let i = 0; i < 5; i++) repo.addLog(makeLog(addDays('2026-11-26', i), 30));
    const store = createAppStore(repo, { now: () => new Date(2026, 10, 30, 21, 0, 0) });
    store.getState().init();
    const view = await renderWithProviders(<RecapStory year={2026} preview onClose={jest.fn()} />, {
      store,
    });
    await act(async () => undefined);
    expect(screen.getByText(INTRO)).toBeOnTheScreen();
    await view.rerender(<RecapStory year={2026} onClose={jest.fn()} />);
    expect(screen.getByText(/no review for this year yet/)).toBeOnTheScreen();
  });

  describe('counts as the automatic opening of its year', () => {
    /** A habit logged 40 days from Jan 5 in each of `years`, seen on Dec 28, 2026 by default. */
    async function openStory(
      opts: { years?: number[]; year?: number; preview?: boolean; now?: Date } = {},
    ) {
      const { years = [2026], year = 2026, preview = false } = opts;
      const repo = createFakeRepository();
      const createdOn = `${Math.min(...years, 2025)}-01-05`;
      repo.createHabit(makeHabit({ createdOn }), makeRevision({ effectiveFrom: createdOn }), null);
      for (const y of years) {
        for (let i = 0; i < 40; i++) repo.addLog(makeLog(addDays(`${y}-01-05`, i), 30));
      }
      const store = createAppStore(repo, { now: () => opts.now ?? clock.now() });
      store.getState().init();
      await renderWithProviders(<RecapStory year={year} preview={preview} onClose={jest.fn()} />, {
        store,
      });
      await act(async () => undefined);
      return repo;
    }

    it('when it opens, even if it is closed at once', async () => {
      const repo = await openStory();
      expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
      expect(repo.getSetting(autoShownKey(2026))).toBe(true);
    });

    it('in January, for the year before', async () => {
      const repo = await openStory({ now: new Date(2027, 0, 10, 9, 0, 0) });
      expect(repo.getSetting(autoShownKey(2026))).toBe(true);
    });

    it('but the preview does not', async () => {
      const repo = await openStory({ preview: true });
      expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
      expect(repo.getSetting(autoShownKey(2026))).toBeUndefined();
    });

    it('but an older year does not', async () => {
      const repo = await openStory({ years: [2025, 2026], year: 2025 });
      expect(screen.getByLabelText(/Your 2025 in habits/)).toBeOnTheScreen();
      expect(repo.getSetting(autoShownKey(2025))).toBeUndefined();
      expect(repo.getSetting(autoShownKey(2026))).toBeUndefined();
    });

    it('but a year without a review does not', async () => {
      const repo = await openStory({ years: [] });
      expect(screen.getByText(/no review for this year yet/)).toBeOnTheScreen();
      expect(repo.getSetting(autoShownKey(2026))).toBeUndefined();
    });

    it('but a review opened outside the season does not', async () => {
      const repo = await openStory({ now: new Date(2027, 5, 1, 9, 0, 0) });
      expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
      expect(repo.getSetting(autoShownKey(2026))).toBeUndefined();
    });
  });

  it('shows a kind message for a year without a recap', async () => {
    const { onClose } = await renderStory({ year: 2024 });
    expect(screen.getByText(/no review for this year yet/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Done'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
