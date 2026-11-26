import { fireEvent, screen } from '@testing-library/react-native';
import * as Reanimated from 'react-native-reanimated';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { ProgressBar } from '../ProgressBar';
import { QuickLogButton } from '../QuickLogButton';

jest.mock('../motion', () => ({
  useMotion: () => ({ reduced: true, enter: 120, exit: 120, log: 120 }),
}));

describe('reduced motion', () => {
  afterEach(() => jest.restoreAllMocks());

  it('ProgressBar jumps without starting a timing animation', async () => {
    const timing = jest.spyOn(Reanimated, 'withTiming');
    await renderWithProviders(
      <ProgressBar value={2} max={3} tone="onPace" accessibilityLabel="Gym" />,
    );
    expect(timing).not.toHaveBeenCalled();
  });

  it('QuickLogButton does not scale but still handles the press', async () => {
    const spring = jest.spyOn(Reanimated, 'withSpring');
    const onPress = jest.fn();
    await renderWithProviders(
      <QuickLogButton glyph="check" done={false} onPress={onPress} accessibilityLabel="Log" />,
    );
    fireEvent(screen.getByLabelText('Log'), 'pressIn');
    fireEvent(screen.getByLabelText('Log'), 'pressOut');
    fireEvent.press(screen.getByLabelText('Log'));
    expect(spring).not.toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
