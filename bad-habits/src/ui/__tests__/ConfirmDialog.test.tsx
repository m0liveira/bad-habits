import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { ConfirmDialog } from '../ConfirmDialog';

async function setup(open = true, destructive = true) {
  const onCancel = jest.fn();
  const onConfirm = jest.fn();
  await renderWithProviders(
    <ConfirmDialog
      open={open}
      title="Delete habit?"
      body="This removes its history."
      cancelLabel="Cancel"
      confirmLabel="Delete"
      destructive={destructive}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />,
  );
  return { onCancel, onConfirm };
}

describe('ConfirmDialog', () => {
  it('confirms and cancels', async () => {
    const { onCancel, onConfirm } = await setup();
    expect(screen.getByText('This removes its history.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('tapping the scrim cancels', async () => {
    const { onCancel, onConfirm } = await setup();
    await fireEvent.press(screen.getByTestId('confirm-scrim'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('back closes the dialog as cancel', async () => {
    const { onCancel, onConfirm } = await setup();
    await fireEvent(screen.getByTestId('confirm-modal'), 'requestClose');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('renders nothing while closed', async () => {
    await setup(false);
    expect(screen.queryByText('Delete habit?')).toBeNull();
  });
});
