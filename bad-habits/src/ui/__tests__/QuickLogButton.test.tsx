import { fireEvent, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { QuickLogButton } from '../QuickLogButton';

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
