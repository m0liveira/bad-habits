import { screen } from '@testing-library/react-native';
import { HABIT_ICON_KEYS } from '@/domain/icons';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { HabitIcon } from '../HabitIcon';

it('renders every curated key with a real lucide icon', async () => {
  for (const key of HABIT_ICON_KEYS) {
    await renderWithProviders(<HabitIcon icon={key} testID="i" />);
    expect(screen.getByTestId(`habit-icon-${key}`, { hidden: true })).toBeTruthy();
  }
});

it('falls back to the question icon for unknown keys', async () => {
  await renderWithProviders(<HabitIcon icon="📚" />);
  expect(screen.getByTestId('habit-icon-unknown', { hidden: true })).toBeTruthy();
});
