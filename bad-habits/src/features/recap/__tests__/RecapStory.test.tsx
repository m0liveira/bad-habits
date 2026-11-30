import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import type { StoreApi } from 'zustand';
import { addDays } from '@/domain/engine/periods';
import { createAppStore, type AppState } from '@/state/store';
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

/** One daily habit logged every day from Jan 5 to Feb 13, 2026 (40 days shown up). */
function storeWithYear(): StoreApi<AppState> {
  const repo = createFakeRepository();
  const habit = makeHabit({ createdOn: '2026-01-05' });
  repo.createHabit(habit, makeRevision({ effectiveFrom: '2026-01-05' }), null);
  for (let i = 0; i < 40; i++) repo.addLog(makeLog(addDays('2026-01-05', i), 30));
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

const INTRO = /Your 2026 in habits/;
const DAYS = /days you showed up for at least one habit/;

async function renderStory(opts: { year?: number; onShare?: jest.Mock } = {}) {
  const onClose = jest.fn();
  await renderWithProviders(
    <RecapStory year={opts.year ?? 2026} onClose={onClose} onShare={opts.onShare} />,
    { store: storeWithYear() },
  );
  // Let the screen reader check settle.
  await act(async () => undefined);
  return { onClose };
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

let screenReader = false;
beforeEach(() => {
  jest.useFakeTimers();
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
    await fireEvent.press(screen.getByLabelText('Next card'));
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

  it('never advances on a timer with reduced motion on', async () => {
    mockReduced.mockReturnValue(true);
    await renderStory();
    await advance(3 * ADVANCE_MS);
    expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
    expect(screen.getByLabelText('Next')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Next'));
    // The number shows its final value straight away.
    expect(screen.getByText('40')).toBeOnTheScreen();
  });

  it('offers watch again and done on the last card', async () => {
    const { onClose } = await renderStory();
    expect(screen.queryByLabelText('Watch again')).toBeNull();
    for (let i = 0; i < 20 && !screen.queryByLabelText('Watch again'); i++) {
      await fireEvent.press(screen.getByLabelText('Next card'));
    }
    expect(screen.getByText('Bad Habits · 2026')).toBeOnTheScreen();
    // The last card waits instead of moving on.
    await advance(2 * ADVANCE_MS);
    expect(screen.getByLabelText('Watch again')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Watch again'));
    expect(screen.getByLabelText(INTRO)).toBeOnTheScreen();
    for (let i = 0; i < 20 && !screen.queryByLabelText('Done'); i++) {
      await fireEvent.press(screen.getByLabelText('Next card'));
    }
    await fireEvent.press(screen.getByLabelText('Done'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes with the close button', async () => {
    const { onClose } = await renderStory();
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shares the card on screen', async () => {
    const onShare = jest.fn();
    await renderStory({ onShare });
    await fireEvent.press(screen.getByLabelText('Next card'));
    await fireEvent.press(screen.getByLabelText('Share'));
    expect(onShare).toHaveBeenCalledWith(expect.objectContaining({ kind: 'days' }));
  });

  it('shows a kind message for a year without a recap', async () => {
    const { onClose } = await renderStory({ year: 2024 });
    expect(screen.getByText(/no review for this year yet/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Done'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
