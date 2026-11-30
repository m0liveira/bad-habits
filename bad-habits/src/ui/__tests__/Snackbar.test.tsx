import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { StyleSheet } from 'react-native';
import { palettes } from '@/theme/tokens';
import { Snackbar, snackbarBottom, swipeDecision } from '../Snackbar';

describe('Snackbar', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('hides itself after 5000ms', async () => {
    const onHide = jest.fn();
    await renderWithProviders(<Snackbar message="Entry deleted" visible onHide={onHide} />);
    await act(() => jest.advanceTimersByTime(4999));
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
    await view.rerender(<Snackbar message="Two" visible onHide={onHide} />);
    await act(async () => {
      jest.advanceTimersByTime(4999);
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
