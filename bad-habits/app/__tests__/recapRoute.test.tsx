import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithProviders } from '../../test/renderWithProviders';
import RecapRoute from '../recap/[year]';

const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace, canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
}));

describe('recap route', () => {
  it.each(['2024', 'abc'])('shows the kind message for %s and leaves with Done', async (year) => {
    mockParams = { year };
    await renderWithProviders(<RecapRoute />);
    expect(screen.getByText(/no review for this year yet/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Done'));
    expect(mockBack).toHaveBeenCalled();
  });
});
