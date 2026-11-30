import { act, fireEvent, screen } from '@testing-library/react-native';
import { createRef } from 'react';
import { Keyboard, Platform, Text } from 'react-native';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { Sheet } from '../Sheet';

describe('Sheet', () => {
  afterEach(() => jest.restoreAllMocks());

  it('keeps the plain layout unless asked to scroll', async () => {
    const view = await renderWithProviders(
      <Sheet open onClose={jest.fn()}>
        <Text>content</Text>
      </Sheet>,
    );
    expect(screen.queryByTestId('sheet-scroll')).toBeNull();
    await view.rerender(
      <Sheet open scroll onClose={jest.fn()}>
        <Text>content</Text>
      </Sheet>,
    );
    expect(screen.getByTestId('sheet-scroll')).toBeTruthy();
  });

  it('caps a scrolling sheet to the room above the keyboard', async () => {
    const handlers = new Map<string, (e: unknown) => void>();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, fn: () => void) => {
      handlers.set(name, fn);
      return { remove: jest.fn() };
    }) as never);
    await renderWithProviders(
      <Sheet
        open
        scroll={{
          ref: createRef(),
          onLayout: jest.fn(),
          onContentSizeChange: jest.fn(),
          onScroll: jest.fn(),
        }}
        onClose={jest.fn()}
      >
        <Text>content</Text>
      </Sheet>,
    );
    const { __modalProps } = jest.requireMock('@gorhom/bottom-sheet');
    const before = __modalProps.last.maxDynamicContentSize as number;
    const ios = Platform.OS === 'ios';
    await act(async () => {
      handlers.get(ios ? 'keyboardWillShow' : 'keyboardDidShow')?.({
        endCoordinates: { height: 300 },
      });
    });
    expect(__modalProps.last.maxDynamicContentSize).toBe(before - 300);
    await act(async () => {
      handlers.get(ios ? 'keyboardWillHide' : 'keyboardDidHide')?.({});
    });
    expect(__modalProps.last.maxDynamicContentSize).toBe(before);
  });

  it('tells the sheet to move with the keyboard', async () => {
    await renderWithProviders(
      <Sheet open onClose={jest.fn()}>
        <Text>content</Text>
      </Sheet>,
    );
    const { __modalProps } = jest.requireMock('@gorhom/bottom-sheet');
    // adjustPan, not adjustResize: with Android edge-to-edge the window never resizes, and
    // the library skips its own keyboard offset in adjustResize mode.
    expect(__modalProps.last).toMatchObject({
      keyboardBehavior: 'interactive',
      keyboardBlurBehavior: 'restore',
      android_keyboardInputMode: 'adjustPan',
    });
  });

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

  it('announces its title as one heading', async () => {
    await renderWithProviders(
      <Sheet open onClose={jest.fn()} title="Day entries">
        <Text>content</Text>
      </Sheet>,
    );
    // The text itself is the heading: a role on a plain wrapper View is never announced.
    expect(screen.getByLabelText('Day entries').props.accessibilityRole).toBe('header');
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
