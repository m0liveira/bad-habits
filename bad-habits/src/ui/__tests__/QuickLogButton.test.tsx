import { act, fireEvent, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { AppState, Platform, StyleSheet } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { palettes, radius, size, space } from '@/theme/tokens';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { HOLD_CANCEL_SLOP, HOLD_START_MS } from '../holdCount';
import { easeOut } from '../motion';
import { QuickLogButton } from '../QuickLogButton';

type Point = { x: number; y: number };
/** The last pan's builder arguments: its callbacks, and the values it was configured with. */
type MockPan = {
  onStart?: (e: Point) => void;
  onUpdate?: (e: Point) => void;
  onEnd?: (e: Point, ok: boolean) => void;
  onFinalize?: (e: Point, ok: boolean) => void;
  enabled?: boolean;
  activateAfterLongPress?: number;
  minDistance?: number;
  runOnJS?: boolean;
};
const mockPan: MockPan = {};
jest.mock('react-native-gesture-handler', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const chain: object = new Proxy(
    {},
    {
      get: (_t, key: string) => (value?: unknown) => {
        (mockPan as Record<string, unknown>)[key] = value;
        return chain;
      },
    },
  );
  return {
    GestureHandlerRootView: View,
    GestureDetector: ({ children }: { children?: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
    Gesture: { Pan: () => chain },
  };
});

let mockReduced = false;
jest.mock('../motion', () => ({
  ...jest.requireActual<typeof import('../motion')>('../motion'),
  useMotion: () => ({ reduced: mockReduced, enter: 300, exit: 200, log: 220 }),
}));

const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

describe('QuickLogButton', () => {
  beforeEach(() => jest.clearAllMocks());

  it('calls onPress and a light haptic', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <QuickLogButton glyph="check" done={false} onPress={onPress} accessibilityLabel="Log Gym" />,
    );
    fireEvent.press(screen.getByLabelText('Log Gym'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  it('is a 44dp rounded square with a 48dp touch target', async () => {
    await renderWithProviders(
      <QuickLogButton glyph="plus" done={false} onPress={jest.fn()} accessibilityLabel="Log" />,
    );
    const button = screen.getByLabelText('Log');
    const style = flat(button.props.style);
    expect(style.width).toBe(44);
    expect(style.height).toBe(44);
    expect(style.borderRadius).toBe(14);
    const slop = button.props.hitSlop;
    expect(style.width + slop * 2).toBeGreaterThanOrEqual(48);
  });

  it('marks done as selected and fills the check', async () => {
    await renderWithProviders(
      <QuickLogButton glyph="check" done onPress={jest.fn()} accessibilityLabel="Log" />,
    );
    expect(screen.getByLabelText('Log').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(screen.getByTestId('icon-check', { includeHiddenElements: true })).toBeTruthy();
  });

  it('keeps the plus once the period is met', async () => {
    await renderWithProviders(
      <QuickLogButton glyph="plus" done onPress={jest.fn()} accessibilityLabel="Log" />,
    );
    expect(screen.getByTestId('icon-plus', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('icon-check', { includeHiddenElements: true })).toBeNull();
  });
});

describe('QuickLogButton motion', () => {
  const quick = (glyph: 'check' | 'plus', done: boolean) => (
    <QuickLogButton glyph={glyph} done={done} onPress={jest.fn()} accessibilityLabel="Log" />
  );
  let withTiming: jest.SpyInstance;
  let withDelay: jest.SpyInstance;

  beforeEach(() => {
    mockReduced = false;
    withTiming = jest.spyOn(Reanimated, 'withTiming');
    withDelay = jest.spyOn(Reanimated, 'withDelay');
  });
  afterEach(() => jest.restoreAllMocks());

  it('does not animate on mount', async () => {
    await renderWithProviders(quick('check', true));
    expect(withTiming).not.toHaveBeenCalled();
    expect(withDelay).not.toHaveBeenCalled();
    expect(screen.getByTestId('icon-check', { includeHiddenElements: true })).toBeTruthy();
  });

  it('fills and draws the check when it becomes done', async () => {
    const view = await renderWithProviders(quick('check', false));
    await view.rerender(quick('check', true));
    expect(withTiming.mock.calls).toContainEqual([1, { duration: 220, easing: easeOut }]);
    expect(withDelay.mock.calls).toContainEqual([40, expect.anything()]);
    expect(withTiming.mock.calls).toContainEqual([0, { duration: 200, easing: easeOut }]);
  });

  it('fills without a check draw on a plus button', async () => {
    const view = await renderWithProviders(quick('plus', false));
    await view.rerender(quick('plus', true));
    expect(withTiming.mock.calls).toEqual([[1, { duration: 220, easing: easeOut }]]);
    expect(withDelay).not.toHaveBeenCalled();
    expect(screen.getByTestId('icon-plus', { includeHiddenElements: true })).toBeTruthy();
  });

  it('fades back in 150ms when undone, keeping the check drawn', async () => {
    const view = await renderWithProviders(quick('check', true));
    await view.rerender(quick('check', false));
    expect(withTiming.mock.calls).toEqual([[0, { duration: 150, easing: easeOut }]]);
    expect(withDelay).not.toHaveBeenCalled();
  });

  it('retargets when undone during the fill', async () => {
    const view = await renderWithProviders(quick('check', false));
    await view.rerender(quick('check', true));
    await view.rerender(quick('check', false));
    expect(withTiming.mock.lastCall).toEqual([0, { duration: 150, easing: easeOut }]);
  });

  it('crossfades in 120ms with reduced motion', async () => {
    mockReduced = true;
    const view = await renderWithProviders(quick('check', false));
    await view.rerender(quick('check', true));
    const calls = withTiming.mock.calls;
    expect(calls).toContainEqual([1, expect.objectContaining({ duration: 120 })]);
    expect(calls.every(([, config]) => config.duration === 120)).toBe(true);
    // The fill and the check's opacity each crossfade in 120ms.
    expect(calls.filter(([to, config]) => to === 1 && config.duration === 120)).toHaveLength(2);
    expect(calls).toContainEqual([1, { duration: 120 }]);
    expect(withDelay).not.toHaveBeenCalled();
  });
});

describe('QuickLogButton hold', () => {
  const on: Point = { x: 22, y: 22 };
  const off: Point = { x: -30, y: 22 };
  const onPress = jest.fn();
  const onCommit = jest.fn();
  const onAddAmount = jest.fn();

  const button = (max = 100, commit: (n: number) => void = onCommit) => (
    <QuickLogButton
      glyph="plus"
      done={false}
      onPress={onPress}
      accessibilityLabel="Log"
      hold={{ max, onCommit: commit, onAddAmount, addAmountLabel: 'Add an amount' }}
    />
  );
  const start = () => act(async () => mockPan.onStart?.(on));
  const moveTo = (at: Point) => act(async () => mockPan.onUpdate?.(at));
  const end = (success = true, at = on) =>
    act(async () => {
      mockPan.onEnd?.(at, success);
      mockPan.onFinalize?.(at, success);
    });
  const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
  const bubble = () => screen.queryByTestId('hold-bubble', { includeHiddenElements: true });
  const shown = () =>
    screen.queryByText(/^\+\d+$/, { includeHiddenElements: true })?.props.children;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    for (const key of Object.keys(mockPan)) delete (mockPan as Record<string, unknown>)[key];
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('starts 400ms into a press, on the JS thread', async () => {
    await renderWithProviders(button());
    expect(mockPan.enabled).toBe(true);
    expect(mockPan.activateAfterLongPress).toBe(HOLD_START_MS);
    expect(mockPan.runOnJS).toBe(true);
    expect(bubble()).toBeNull();
  });

  it('cannot start from a drag on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderWithProviders(button());
    // Past the 8dp touch slop at which the pan fails, so movement alone never activates it.
    expect(mockPan.minDistance).toBe(HOLD_CANCEL_SLOP);
  });

  it('a hold counts up and logs the total once on release', async () => {
    await renderWithProviders(button());
    await start();
    expect(shown()).toBe('+1');
    await wait(332);
    expect(shown()).toBe('+1');
    await wait(1);
    expect(shown()).toBe('+2');
    for (let i = 0; i < 8; i += 1) await wait(333);
    expect(shown()).toBe('+10');
    await wait(120);
    expect(shown()).toBe('+11');
    await end();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(11);
    expect(onPress).not.toHaveBeenCalled();
    expect(bubble()).toBeNull();
    await wait(5000);
    expect(bubble()).toBeNull();
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('sliding off cancels for good', async () => {
    await renderWithProviders(button());
    await start();
    await moveTo({ x: -24, y: 22 });
    expect(bubble()).not.toBeNull();
    await moveTo(off);
    expect(bubble()).toBeNull();
    await moveTo(on);
    await wait(1000);
    expect(bubble()).toBeNull();
    await end();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('lifting off the button logs nothing', async () => {
    await renderWithProviders(button());
    await start();
    await end(true, off);
    expect(onCommit).not.toHaveBeenCalled();
    expect(bubble()).toBeNull();
  });

  it('a cancelled gesture logs nothing', async () => {
    await renderWithProviders(button());
    await start();
    await end(false);
    expect(bubble()).toBeNull();
    await start();
    await act(async () => mockPan.onFinalize?.(on, false));
    expect(bubble()).toBeNull();
    await wait(1000);
    expect(bubble()).toBeNull();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('a press that never became a hold logs nothing here', async () => {
    await renderWithProviders(button());
    await act(async () => mockPan.onFinalize?.(on, false));
    expect(bubble()).toBeNull();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('stops at max', async () => {
    await renderWithProviders(button(3));
    await start();
    await wait(333 * 6);
    expect(shown()).toBe('+3');
    await end();
    expect(onCommit).toHaveBeenCalledWith(3);
  });

  it('keeps the count and the latest callback over a re-render', async () => {
    const latest = jest.fn();
    const view = await renderWithProviders(button());
    await start();
    await wait(333);
    await view.rerender(button(100, latest));
    expect(shown()).toBe('+2');
    await end();
    expect(latest).toHaveBeenCalledWith(2);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('counts from 1 again on the next hold', async () => {
    await renderWithProviders(button());
    await start();
    await wait(333);
    await end();
    await start();
    expect(shown()).toBe('+1');
    await end();
    expect(onCommit.mock.calls).toEqual([[2], [1]]);
  });

  it('stops when the app leaves the foreground', async () => {
    const listeners = new Set<(state: 'background') => void>();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, fn) => {
      listeners.add(fn);
      return { remove: () => listeners.delete(fn) } as never;
    });
    await renderWithProviders(button());
    const idle = listeners.size;
    await start();
    expect(listeners.size).toBe(idle + 1);
    await act(async () => listeners.forEach((fn) => fn('background')));
    expect(bubble()).toBeNull();
    expect(listeners.size).toBe(idle);
    await wait(1000);
    expect(bubble()).toBeNull();
    await end();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('stops when it unmounts', async () => {
    const view = await renderWithProviders(button());
    // The test renderer keeps a timer of its own and queues zero-delay work: count past those.
    await wait(0);
    const own = jest.getTimerCount();
    await start();
    await wait(0);
    expect(jest.getTimerCount() - own).toBe(1);
    await view.unmount();
    await wait(0);
    expect(jest.getTimerCount() - own).toBe(0);
    mockPan.onEnd?.(on, true);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('stops when it may no longer hold', async () => {
    const view = await renderWithProviders(button());
    await start();
    await view.rerender(
      <QuickLogButton glyph="plus" done={false} onPress={onPress} accessibilityLabel="Log" />,
    );
    expect(bubble()).toBeNull();
    await end();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('a tap still presses once', async () => {
    await renderWithProviders(button());
    await fireEvent.press(screen.getByLabelText('Log'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onCommit).not.toHaveBeenCalled();
    expect(bubble()).toBeNull();
  });

  it('no hold without the prop', async () => {
    await renderWithProviders(
      <QuickLogButton glyph="plus" done={false} onPress={onPress} accessibilityLabel="Log" />,
    );
    expect(mockPan.enabled).toBe(false);
    await start();
    expect(bubble()).toBeNull();
  });

  it('offers Add an amount to screen readers', async () => {
    const view = await renderWithProviders(button());
    const node = screen.getByLabelText('Log');
    expect(node.props.accessibilityActions).toEqual([
      { name: 'addAmount', label: 'Add an amount' },
    ]);
    await fireEvent(node, 'accessibilityAction', { nativeEvent: { actionName: 'other' } });
    expect(onAddAmount).not.toHaveBeenCalled();
    await fireEvent(node, 'accessibilityAction', { nativeEvent: { actionName: 'addAmount' } });
    expect(onAddAmount).toHaveBeenCalledTimes(1);
    await view.rerender(
      <QuickLogButton glyph="plus" done={false} onPress={onPress} accessibilityLabel="Log" />,
    );
    expect(screen.getByLabelText('Log').props.accessibilityActions).toBeUndefined();
  });

  it('ticks with a light haptic each count', async () => {
    await renderWithProviders(button());
    await start();
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    await wait(333);
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(2);
    await end();
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(2);
  });

  it('shows the count beside the button, for sighted use only', async () => {
    await renderWithProviders(button());
    await start();
    const node = bubble();
    expect(node?.props.pointerEvents).toBe('none');
    expect(node?.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(node?.props.accessibilityElementsHidden).toBe(true);
    expect(StyleSheet.flatten(node?.props.style)).toMatchObject({
      position: 'absolute',
      right: size.quickLog + space.sm,
      backgroundColor: palettes.light.primary,
      borderRadius: radius.sm,
    });
    const text = screen.getByText('+1', { includeHiddenElements: true });
    expect(StyleSheet.flatten(text.props.style)).toMatchObject({
      color: palettes.light.onPrimary,
      fontVariant: ['tabular-nums'],
    });
    await end();
  });
});
