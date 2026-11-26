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

  it('is at least 48dp square', async () => {
    await renderWithProviders(
      <QuickLogButton glyph="plusOne" done={false} onPress={jest.fn()} accessibilityLabel="Log" />,
    );
    const style = flat(screen.getByLabelText('Log').props.style);
    expect(style.width).toBeGreaterThanOrEqual(48);
    expect(style.height).toBeGreaterThanOrEqual(48);
  });

  it('marks done as selected and shows the check', async () => {
    await renderWithProviders(
      <QuickLogButton glyph="check" done onPress={jest.fn()} accessibilityLabel="Log" />,
    );
    expect(screen.getByLabelText('Log').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(screen.getByTestId('icon-check', { includeHiddenElements: true })).toBeTruthy();
  });
});
