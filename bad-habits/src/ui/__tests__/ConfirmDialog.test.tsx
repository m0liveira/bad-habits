import type * as ReactNative from 'react-native';
import { AccessibilityInfo, Platform } from 'react-native';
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

afterEach(() => jest.restoreAllMocks());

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

  it('moves TalkBack focus to the title when it opens on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus');
    // The test renderer has no native views, so findNodeHandle would give null. The spy goes on
    // the module itself: `import *` would only spy on a copy.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('react-native') as typeof ReactNative;
    jest.spyOn(rn, 'findNodeHandle').mockReturnValue(42);
    await setup();
    await fireEvent(screen.getByTestId('confirm-modal'), 'show');
    expect(focus).toHaveBeenCalledWith(42);
  });

  it('wraps the buttons so long labels fit at large font sizes', async () => {
    await setup();
    const row = screen.getByTestId('confirm-actions');
    const style = Object.assign({}, ...[row.props.style].flat(Infinity).filter(Boolean));
    expect(style.flexWrap).toBe('wrap');
  });

  it('renders nothing while closed', async () => {
    await setup(false);
    expect(screen.queryByText('Delete habit?')).toBeNull();
  });

  it('keeps confirm disabled until the typed word matches', async () => {
    const onConfirm = jest.fn();
    await renderWithProviders(
      <ConfirmDialog
        open
        title="Replace?"
        body="Body"
        cancelLabel="Cancel"
        confirmLabel="Replace"
        requireTyped="replace"
        typedLabel="Type replace"
        onCancel={jest.fn()}
        onConfirm={onConfirm}
      />,
    );
    const confirm = () => screen.getByRole('button', { name: 'Replace' });
    await fireEvent.press(confirm());
    expect(onConfirm).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Type replace'), 'repla');
    await fireEvent.press(confirm());
    expect(onConfirm).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Type replace'), '  Replace ');
    await fireEvent.press(confirm());
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
