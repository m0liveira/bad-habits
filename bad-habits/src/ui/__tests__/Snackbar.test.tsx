import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { StyleSheet } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { duration, palettes } from '@/theme/tokens';
import { easeOut } from '../motion';
import { useLift } from '../lift';
import { Snackbar, snackbarBottom, swipeDecision } from '../Snackbar';

type PanCb = { onUpdate?: (e: object) => void; onEnd?: (e: object, ok: boolean) => void };
const mockPan: PanCb = {};
jest.mock('react-native-gesture-handler', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const pan: Record<string, unknown> = {};
  const chain = new Proxy(pan, {
    get: (_t, key: string) => (fn?: unknown) => {
      if (key === 'onUpdate' || key === 'onEnd') (mockPan as Record<string, unknown>)[key] = fn;
      return chain;
    },
  });
  return {
    GestureHandlerRootView: View,
    GestureDetector: ({ children }: { children?: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
    Gesture: { Pan: () => chain },
  };
});
let mockReduced = false;
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  useReducedMotion: () => mockReduced,
}));

describe('Snackbar', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockReduced = false;
  });
  afterEach(() => jest.useRealTimers());

  it('hides itself after 5000ms', async () => {
    const onHide = jest.fn();
    await renderWithProviders(<Snackbar message="Entry deleted" visible onHide={onHide} />);
    await act(() => jest.advanceTimersByTime(5000));
    expect(onHide).not.toHaveBeenCalled();
    await act(() => jest.advanceTimersByTime(149));
    expect(onHide).not.toHaveBeenCalled();
    await act(() => jest.advanceTimersByTime(1));
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it('does not fire onHide once it has been hidden', async () => {
    const onHide = jest.fn();
    const view = await renderWithProviders(
      <Snackbar message="Entry deleted" visible onHide={onHide} />,
    );
    await view.rerender(<Snackbar message="Entry deleted" visible={false} onHide={onHide} />);
    await act(() => jest.advanceTimersByTime(6000));
    expect(onHide).not.toHaveBeenCalled();
  });

  it('runs the action when pressed', async () => {
    const onAction = jest.fn();
    await renderWithProviders(
      <Snackbar
        message="Entry deleted"
        actionLabel="Undo"
        onAction={onAction}
        visible
        onHide={jest.fn()}
      />,
    );
    await fireEvent.press(screen.getByText('Undo'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('hides without running the action when the close button is pressed', async () => {
    const onHide = jest.fn();
    const onAction = jest.fn();
    await renderWithProviders(
      <Snackbar
        message="Entry deleted"
        actionLabel="Undo"
        onAction={onAction}
        visible
        onHide={onHide}
      />,
    );
    await fireEvent.press(screen.getByLabelText('Dismiss'));
    await act(() => jest.advanceTimersByTime(150));
    expect(onHide).toHaveBeenCalledTimes(1);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('hides once even if the timer fires after a dismissal', async () => {
    const onHide = jest.fn();
    await renderWithProviders(<Snackbar message="Entry deleted" visible onHide={onHide} />);
    await fireEvent.press(screen.getByLabelText('Dismiss'));
    await act(async () => {
      jest.advanceTimersByTime(6000);
    });
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it('restarts the timer and the once-guard when the message changes', async () => {
    const onHide = jest.fn();
    const view = await renderWithProviders(<Snackbar message="One" visible onHide={onHide} />);
    await fireEvent.press(screen.getByLabelText('Dismiss'));
    await act(() => jest.advanceTimersByTime(150));
    await view.rerender(<Snackbar message="Two" visible onHide={onHide} />);
    await act(async () => {
      jest.advanceTimersByTime(5149);
    });
    expect(onHide).toHaveBeenCalledTimes(1);
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(onHide).toHaveBeenCalledTimes(2);
  });

  it('uses the surface colour and an outline', async () => {
    await renderWithProviders(<Snackbar message="Entry deleted" visible onHide={jest.fn()} />);
    const style = StyleSheet.flatten(screen.getByTestId('snackbar').props.style);
    expect(style.backgroundColor).toBe(palettes.light.surface);
    expect(style.borderColor).toBe(palettes.light.border);
    expect(style.borderWidth).toBe(1);
  });

  it('keeps the live region on the container', async () => {
    await renderWithProviders(<Snackbar message="Entry deleted" visible onHide={jest.fn()} />);
    expect(screen.getByTestId('snackbar').props.accessibilityLiveRegion).toBe('polite');
  });
});

describe('Snackbar motion', () => {
  let withTiming: jest.SpyInstance;
  beforeEach(() => {
    jest.useFakeTimers();
    mockReduced = false;
    withTiming = jest.spyOn(Reanimated, 'withTiming');
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('enters by fading and rising', async () => {
    await renderWithProviders(<Snackbar message="A" visible onHide={jest.fn()} />);
    expect(withTiming.mock.calls).toEqual([
      [1, { duration: 220, easing: easeOut }],
      [0, { duration: 220, easing: easeOut }],
    ]);
  });

  it('leaves by fading and sinking before it hides', async () => {
    const onHide = jest.fn();
    await renderWithProviders(<Snackbar message="A" visible onHide={onHide} />);
    withTiming.mockClear();
    await act(() => jest.advanceTimersByTime(5000));
    expect(withTiming.mock.calls).toEqual([
      [0, { duration: 150, easing: easeOut }],
      [8, { duration: 150, easing: easeOut }],
    ]);
    expect(onHide).not.toHaveBeenCalled();
    await act(() => jest.advanceTimersByTime(150));
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it('plays the exit before the close button hides it', async () => {
    const onHide = jest.fn();
    await renderWithProviders(<Snackbar message="A" visible onHide={onHide} />);
    await fireEvent.press(screen.getByLabelText('Dismiss'));
    await act(() => jest.advanceTimersByTime(149));
    expect(onHide).not.toHaveBeenCalled();
    await act(() => jest.advanceTimersByTime(1));
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it('unmounting mid-exit never calls onHide', async () => {
    const onHide = jest.fn();
    const view = await renderWithProviders(<Snackbar message="A" visible onHide={onHide} />);
    await act(() => jest.advanceTimersByTime(5000));
    await view.unmount();
    await act(() => jest.advanceTimersByTime(1000));
    expect(onHide).not.toHaveBeenCalled();
  });

  it('runs Undo at once', async () => {
    const onAction = jest.fn();
    await renderWithProviders(
      <Snackbar message="A" actionLabel="Undo" onAction={onAction} visible onHide={jest.fn()} />,
    );
    await fireEvent.press(screen.getByText('Undo'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('runs Undo while the timed exit is fading', async () => {
    const onAction = jest.fn();
    await renderWithProviders(
      <Snackbar message="A" actionLabel="Undo" onAction={onAction} visible onHide={jest.fn()} />,
    );
    await act(() => jest.advanceTimersByTime(5000));
    await fireEvent.press(screen.getByText('Undo'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('never hides the old notice after a re-key during the close fade', async () => {
    const oldHide = jest.fn();
    const view = await renderWithProviders(
      <Snackbar key="1" message="A" visible onHide={oldHide} />,
    );
    await fireEvent.press(screen.getByLabelText('Dismiss'));
    await act(() => jest.advanceTimersByTime(50));
    await view.rerender(<Snackbar key="2" message="B" visible onHide={jest.fn()} />);
    await act(() => jest.advanceTimersByTime(1000));
    expect(oldHide).not.toHaveBeenCalled();
  });

  it('with reduced motion only fades, over 120ms, without moving', async () => {
    mockReduced = true;
    const onHide = jest.fn();
    await renderWithProviders(<Snackbar message="A" visible onHide={onHide} />);
    expect(withTiming.mock.calls).toEqual([[1, { duration: 120, easing: easeOut }]]);
    withTiming.mockClear();
    await act(() => jest.advanceTimersByTime(5000));
    expect(withTiming.mock.calls).toEqual([[0, { duration: 120, easing: easeOut }]]);
    await act(() => jest.advanceTimersByTime(119));
    expect(onHide).not.toHaveBeenCalled();
    await act(() => jest.advanceTimersByTime(1));
    expect(onHide).toHaveBeenCalledTimes(1);
  });
});

describe('snackbarBottom', () => {
  const base = { insetBottom: 24, navBarHeight: 64, space: { sm: 8, md: 12, lg: 16 } };
  it('places it above the nav bar on tab screens', () => {
    expect(snackbarBottom({ ...base, aboveNavBar: true })).toBe(108);
  });
  it('places it above the gesture area elsewhere', () => {
    expect(snackbarBottom({ ...base, aboveNavBar: false })).toBe(40);
  });
});

describe('swipeDecision', () => {
  it('dismisses past 64 dp sideways, either way', () => {
    expect(swipeDecision(64, 0)).toBe('dismiss');
    expect(swipeDecision(-64, 5)).toBe('dismiss');
  });
  it('dismisses past 32 dp down', () => {
    expect(swipeDecision(0, 32)).toBe('dismiss');
  });
  it('springs back below the thresholds and when moving up', () => {
    expect(swipeDecision(63, 31)).toBe('back');
    expect(swipeDecision(0, -80)).toBe('back');
  });
});

describe('Snackbar swipe', () => {
  const drag = (dx: number, dy: number, ok = true) =>
    mockPan.onEnd?.({ translationX: dx, translationY: dy }, ok);
  const settle = async (ms: number) =>
    act(async () => {
      jest.advanceTimersByTime(ms);
    });
  beforeEach(() => {
    jest.useFakeTimers();
    mockReduced = false;
  });
  afterEach(() => jest.useRealTimers());

  it('hides once after the exit animation, never runs the action', async () => {
    const onHide = jest.fn();
    const onAction = jest.fn();
    await renderWithProviders(
      <Snackbar message="A" actionLabel="Undo" onAction={onAction} visible onHide={onHide} />,
    );
    await act(async () => drag(80, 0));
    expect(onHide).not.toHaveBeenCalled();
    await settle(duration.sheetExit);
    expect(onHide).toHaveBeenCalledTimes(1);
    await settle(6000);
    expect(onHide).toHaveBeenCalledTimes(1);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('hides at once with reduced motion', async () => {
    mockReduced = true;
    const onHide = jest.fn();
    await renderWithProviders(<Snackbar message="A" visible onHide={onHide} />);
    await act(async () => drag(0, 40));
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it('springs back below the threshold and when cancelled', async () => {
    const onHide = jest.fn();
    await renderWithProviders(<Snackbar message="A" visible onHide={onHide} />);
    await act(async () => drag(10, 0));
    await act(async () => drag(200, 0, false));
    await settle(duration.sheetExit);
    expect(onHide).not.toHaveBeenCalled();
  });

  it('ignores Undo and later drags during the fly-out', async () => {
    const onHide = jest.fn();
    const onAction = jest.fn();
    await renderWithProviders(
      <Snackbar message="A" actionLabel="Undo" onAction={onAction} visible onHide={onHide} />,
    );
    await act(async () => drag(80, 0));
    await fireEvent.press(screen.getByText('Undo'));
    await act(async () => drag(0, 0));
    await settle(duration.sheetExit);
    expect(onAction).not.toHaveBeenCalled();
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it('does not dismiss a new message shown during the fly-out (unkeyed)', async () => {
    const onHide = jest.fn();
    const view = await renderWithProviders(<Snackbar message="A" visible onHide={onHide} />);
    await act(async () => drag(80, 0));
    await view.rerender(<Snackbar message="B" visible onHide={onHide} />);
    await settle(duration.sheetExit);
    expect(onHide).not.toHaveBeenCalled();
    expect(screen.getByText('B')).toBeTruthy();
    await settle(5000);
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it('does not dismiss a new keyed notice shown during the fly-out', async () => {
    const oldHide = jest.fn();
    const newHide = jest.fn();
    const view = await renderWithProviders(
      <Snackbar key="1" message="A" visible onHide={oldHide} />,
    );
    await act(async () => drag(80, 0));
    await view.rerender(<Snackbar key="2" message="B" visible onHide={newHide} />);
    await settle(duration.sheetExit);
    expect(oldHide).not.toHaveBeenCalled();
    expect(newHide).not.toHaveBeenCalled();
    expect(screen.getByText('B')).toBeTruthy();
  });
});

describe('Snackbar position and lift', () => {
  it('renders its bottom above the nav bar when asked', async () => {
    await renderWithProviders(<Snackbar message="A" visible aboveNavBar onHide={jest.fn()} />);
    const style = StyleSheet.flatten(screen.getByTestId('snackbar').props.style);
    // test insets are 0: space.md + navBarHeight + space.sm
    expect(style.bottom).toBe(12 + 64 + 8);
  });
  it('has no shadow in dark and a soft one in light', async () => {
    const seen: Record<string, object> = {};
    function Probe({ id }: { id: string }) {
      seen[id] = useLift();
      return null;
    }
    await renderWithProviders(<Probe id="dark" />, { scheme: 'dark' });
    await renderWithProviders(<Probe id="light" />, { scheme: 'light' });
    expect(seen.dark).toEqual({ elevation: 0, shadowOpacity: 0 });
    expect(seen.light).toMatchObject({ elevation: 6, shadowOpacity: 0.08, shadowRadius: 12 });
  });
});
