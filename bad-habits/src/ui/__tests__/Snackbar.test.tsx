import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { Snackbar } from '../Snackbar';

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
    fireEvent.press(screen.getByText('Undo'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
