import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { Sheet } from '../Sheet';

describe('Sheet', () => {
  it('shows its title and children only while open', async () => {
    const view = await renderWithProviders(
      <Sheet open={false} onClose={jest.fn()} title="Day entries">
        <Text>content</Text>
      </Sheet>,
    );
    expect(screen.queryByText('content')).toBeNull();
    await view.rerender(
      <Sheet open onClose={jest.fn()} title="Day entries">
        <Text>content</Text>
      </Sheet>,
    );
    expect(screen.getByText('Day entries')).toBeTruthy();
    expect(screen.getByText('content')).toBeTruthy();
  });

  it('calls onClose once for a user dismissal', async () => {
    const onClose = jest.fn();
    await renderWithProviders(
      <Sheet open onClose={onClose}>
        <Text>content</Text>
      </Sheet>,
    );
    fireEvent.press(screen.getByTestId('sheet-user-dismiss'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not call onClose when the parent closes it', async () => {
    const onClose = jest.fn();
    const view = await renderWithProviders(
      <Sheet open onClose={onClose}>
        <Text>content</Text>
      </Sheet>,
    );
    await view.rerender(
      <Sheet open={false} onClose={onClose}>
        <Text>content</Text>
      </Sheet>,
    );
    expect(screen.queryByText('content')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  // @gorhom/bottom-sheet v5 ignores present() after a dismiss() on a sheet that is not open
  // (the jest mock copies that), so these guard against calling dismiss() at the wrong time.
  it('opens after starting closed', async () => {
    const view = await renderWithProviders(
      <Sheet open={false} onClose={jest.fn()}>
        <Text>content</Text>
      </Sheet>,
    );
    await view.rerender(
      <Sheet open onClose={jest.fn()}>
        <Text>content</Text>
      </Sheet>,
    );
    expect(screen.getByText('content')).toBeTruthy();
  });

  it('opens again after a user dismissal', async () => {
    const sheet = (open: boolean) => (
      <Sheet open={open} onClose={jest.fn()}>
        <Text>content</Text>
      </Sheet>
    );
    const view = await renderWithProviders(sheet(true));
    await fireEvent.press(screen.getByTestId('sheet-user-dismiss'));
    await view.rerender(sheet(false));
    await view.rerender(sheet(true));
    expect(screen.getByText('content')).toBeTruthy();
  });

  it('opens again after the parent closed it', async () => {
    const sheet = (open: boolean) => (
      <Sheet open={open} onClose={jest.fn()}>
        <Text>content</Text>
      </Sheet>
    );
    const view = await renderWithProviders(sheet(true));
    await view.rerender(sheet(false));
    await view.rerender(sheet(true));
    expect(screen.getByText('content')).toBeTruthy();
  });
});
