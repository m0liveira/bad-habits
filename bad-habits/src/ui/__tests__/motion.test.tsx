import { renderHook } from '@testing-library/react-native';
import { duration } from '@/theme/tokens';
import { useMotion } from '../motion';

const mockReduced = jest.fn(() => false);
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  useReducedMotion: () => mockReduced(),
}));

describe('useMotion', () => {
  it('uses the token durations normally', async () => {
    mockReduced.mockReturnValue(false);
    const { result } = await renderHook(() => useMotion());
    expect(result.current).toEqual({
      reduced: false,
      enter: duration.sheetEnter,
      exit: duration.sheetExit,
      log: duration.log,
    });
  });

  it('collapses every duration to the crossfade when reduced', async () => {
    mockReduced.mockReturnValue(true);
    const { result } = await renderHook(() => useMotion());
    const d = duration.reducedCrossfade;
    expect(result.current).toEqual({ reduced: true, enter: d, exit: d, log: d });
  });
});
