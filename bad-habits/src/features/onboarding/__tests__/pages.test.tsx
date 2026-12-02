import type { ComponentType } from 'react';
import { screen } from '@testing-library/react-native';
import { StyleSheet, View } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { ONBOARDING_MOTION } from '../entrance';
import { ART_SIZE, PAGES } from '../pages';

// Reanimated's jest mock makes a new shared value on every render, so a value set in an effect is
// lost on the next render. Keep one per component, as the real library does.
jest.mock('react-native-reanimated', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const mock = jest.requireActual('react-native-reanimated/mock');
  return {
    ...mock,
    useSharedValue: (init: unknown) => {
      const kept = React.useRef<unknown>(null);
      if (kept.current === null) kept.current = mock.useSharedValue(init);
      return kept.current;
    },
  };
});

const mockMotion = { reduced: false, enter: 300, exit: 200, log: 220 };
jest.mock('@/ui/motion', () => ({ useMotion: () => mockMotion }));

type Art = ComponentType<{ active: boolean; hold?: boolean }>;
const hidden = { includeHiddenElements: true };
const ARTS = PAGES.map((p, i) => [['hello', 'levels', 'misses', 'why'][i], p.Art as Art] as const);

/** The animated parts of the art on screen, as drawn now (each part has a testID `art-…`). */
const drawn = () =>
  screen
    .getAllByTestId(/^art-/, hidden)
    .map((e) => ({ id: e.props.testID as string, style: StyleSheet.flatten(e.props.style) }));

let view: Awaited<ReturnType<typeof renderWithProviders>>;
async function show(Art: Art, active: boolean) {
  view = await renderWithProviders(<Art active={active} />);
}
/** `hold`: the page changed by Next or Back (it slides away), not by a swipe. */
async function setActive(Art: Art, active: boolean, hold = false) {
  await view.rerender(<Art active={active} hold={hold} />);
}
/**
 * Reanimated's jest mock lands every animation on its target at once, but a style is only read
 * on render: render again (same props, so nothing restarts) to see where the values are now.
 */
async function settle(Art: Art, active: boolean, hold = false) {
  await view.rerender(<Art active={active} hold={hold} />);
}

/** The art as reduced motion shows it: its finished picture. */
async function finished(Art: Art) {
  mockMotion.reduced = true;
  await show(Art, true);
  const styles = drawn();
  await view.unmount();
  mockMotion.reduced = false;
  return styles;
}

let timing: jest.SpyInstance;
let delay: jest.SpyInstance;
let cancel: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers();
  mockMotion.reduced = false;
  timing = jest.spyOn(Reanimated, 'withTiming');
  delay = jest.spyOn(Reanimated, 'withDelay');
  cancel = jest.spyOn(Reanimated, 'cancelAnimation');
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe.each(ARTS)('the %s art', (_name, Art) => {
  it('while not the current page, holds its starting picture and plays nothing', async () => {
    const end = await finished(Art);
    timing.mockClear();
    await show(Art, false);
    const start = drawn();
    expect(start.length).toBeGreaterThan(0);
    expect(start).not.toEqual(end);
    await settle(Art, false);
    expect(drawn()).toEqual(start);
    expect(timing).not.toHaveBeenCalled();
  });

  it('plays its entrance once when it becomes the current page, in 0.6–0.9 s', async () => {
    const end = await finished(Art);
    await show(Art, false);
    timing.mockClear();
    delay.mockClear();
    await setActive(Art, true);
    expect(timing).toHaveBeenCalled();
    expect(timing.mock.calls.every(([to]) => to === 1)).toBe(true);
    // Every part starts after its delay: pair each delay with its timing.
    expect(delay).toHaveBeenCalledTimes(timing.mock.calls.length);
    const ends = timing.mock.calls.map(([, config], i) => delay.mock.calls[i][0] + config.duration);
    expect(Math.max(...ends)).toBeGreaterThanOrEqual(600);
    expect(Math.max(...ends)).toBeLessThanOrEqual(900);
    await settle(Art, true);
    expect(drawn()).toEqual(end);
    // Rendering again on the same page does not restart it.
    timing.mockClear();
    await settle(Art, true);
    expect(timing).not.toHaveBeenCalled();
  });

  it('left by Next or Back, it finishes (never frozen half drawn), holds, then returns to the start', async () => {
    await show(Art, false);
    const start = drawn();
    await setActive(Art, true);
    const parts = timing.mock.calls.length;
    timing.mockClear();
    delay.mockClear();
    cancel.mockClear();
    const sequence = jest.spyOn(Reanimated, 'withSequence');
    await setActive(Art, false, true);
    // Not cancelled where it stands: each part runs on to its end (1), then after the hold to 0.
    expect(cancel).not.toHaveBeenCalled();
    expect(sequence).toHaveBeenCalledTimes(parts);
    expect(timing.mock.calls.map(([to]) => to)).toEqual(
      Array.from({ length: parts }, () => [1, 0]).flat(),
    );
    expect(timing.mock.calls[0][1].duration).toBeLessThanOrEqual(200);
    expect(delay.mock.calls.map(([ms]) => ms)).toEqual(
      Array.from({ length: parts }, () => ONBOARDING_MOTION.resetAfter),
    );
    await settle(Art, false, true);
    expect(drawn()).toEqual(start);
  });

  it('left by a swipe (already off screen), it returns to the start at once', async () => {
    await show(Art, false);
    const start = drawn();
    await setActive(Art, true);
    timing.mockClear();
    delay.mockClear();
    cancel.mockClear();
    await setActive(Art, false, false);
    expect(timing).not.toHaveBeenCalled();
    expect(delay).not.toHaveBeenCalled();
    expect(cancel).not.toHaveBeenCalled();
    await settle(Art, false);
    expect(drawn()).toEqual(start);
  });

  it('turning current again replays it', async () => {
    const end = await finished(Art);
    await show(Art, false);
    const start = drawn();
    await setActive(Art, true);
    const played = timing.mock.calls.length;
    await setActive(Art, false);
    await settle(Art, false);
    expect(drawn()).toEqual(start);
    timing.mockClear();
    await setActive(Art, true);
    expect(timing.mock.calls.filter(([to]) => to === 1)).toHaveLength(played);
    await settle(Art, true);
    expect(drawn()).toEqual(end);
  });

  it('unmounting cancels it and leaves no timer behind', async () => {
    /** Timers left after playing, leaving, replaying and unmounting `Shown`. */
    async function timersLeft(Shown: Art) {
      jest.clearAllTimers();
      await show(Shown, false);
      await setActive(Shown, true);
      await setActive(Shown, false);
      await setActive(Shown, true);
      cancel.mockClear();
      await view.unmount();
      return jest.getTimerCount();
    }
    // The providers set timers of their own on each render: the art must add none.
    const plain = await timersLeft(() => <View />);
    expect(await timersLeft(Art)).toBe(plain);
    expect(cancel).toHaveBeenCalled();
  });

  it('with reduced motion shows its finished picture at once, on any page, without animating', async () => {
    const end = await finished(Art);
    mockMotion.reduced = true;
    timing.mockClear();
    delay.mockClear();
    await show(Art, false);
    expect(drawn()).toEqual(end);
    await setActive(Art, true);
    await setActive(Art, false);
    await setActive(Art, true);
    expect(drawn()).toEqual(end);
    expect(timing).not.toHaveBeenCalled();
    expect(delay).not.toHaveBeenCalled();
  });
});

/** The delays of the entrance's parts, in the order they are drawn. */
async function delaysOf(Art: Art) {
  await show(Art, false);
  delay.mockClear();
  await setActive(Art, true);
  return delay.mock.calls.map(([ms]) => ms as number);
}

const transform = (id: string) =>
  Object.assign(
    {},
    ...(StyleSheet.flatten(screen.getByTestId(id, hidden).props.style).transform ?? []),
  );

describe('each art', () => {
  it('Hello: the sprout grows from under its ground, then blinks', async () => {
    const [, Hello] = ARTS[0];
    await show(Hello, false);
    expect(transform('art-sprout').scale).toBeLessThan(0.1);
    // It grows from its foot, where the stem meets the ground (80 of the logo's 108 units, the
    // circle showing 18 to 90).
    const origin = StyleSheet.flatten(screen.getByTestId('art-sprout', hidden).props.style)
      .transformOrigin as number[];
    expect(origin[0]).toBeCloseTo(ART_SIZE / 2);
    expect(origin[1]).toBeCloseTo(((80 - 18) / 72) * ART_SIZE);
    expect(transform('art-eyes').scaleY).toBe(1);
    await view.unmount();
    const [grow, blink] = await delaysOf(Hello);
    expect(blink).toBeGreaterThan(grow);
    await settle(Hello, true);
    expect(transform('art-sprout').scale).toBe(1);
    expect(transform('art-eyes').scaleY).toBe(1);
  });

  it('Levels: the steps rise one by one, the current (third) step last', async () => {
    const [, Levels] = ARTS[1];
    const delays = await delaysOf(Levels);
    expect(delays).toHaveLength(4);
    expect(delays[0]).toBeLessThan(delays[1]);
    expect(delays[1]).toBeLessThan(delays[3]);
    expect(delays[2]).toBe(Math.max(...delays));
  });

  it('Misses: the days fill in turn, the miss stays a hollow ring, the comeback pops in last', async () => {
    const [, Misses] = ARTS[2];
    const delays = await delaysOf(Misses);
    expect(delays).toHaveLength(7);
    expect(delays[3]).toBe(Math.max(...delays));
    const filled = [0, 1, 4, 5, 6].map((i) => delays[i]);
    expect(filled).toEqual([...filled].sort((a, b) => a - b));
    await settle(Misses, true);
    const miss = StyleSheet.flatten(screen.getByTestId('art-day-2', hidden).props.style);
    expect(miss.backgroundColor).toBeUndefined();
    expect(miss.borderWidth).toBeGreaterThan(0);
    // The comeback is a check, not only a colour.
    expect(screen.getByTestId('art-comeback-check', hidden)).toBeTruthy();
  });

  it('Why: the reason line, then the identity line', async () => {
    const [, Why] = ARTS[3];
    const delays = await delaysOf(Why);
    expect(delays).toHaveLength(2);
    expect(delays[0]).toBeLessThan(delays[1]);
  });
});
