import { screen } from '@testing-library/react-native';
import { createAppStore } from '@/state/store';
import { makeHabit, makeRevision } from '../../test/factories';
import { createFakeRepository } from '../../test/fakeRepository';
import { renderWithProviders } from '../../test/renderWithProviders';
import HabitDetailScreen from '../habit/[id]/index';

let mockParams: Record<string, string> = { id: 'read' };
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useIsFocused: () => true,
}));

function storeWithStatus(status: 'active' | 'completed' | 'archived') {
  const repo = createFakeRepository();
  repo.createHabit(makeHabit({ id: 'read', status }), makeRevision({ habitId: 'read' }), null);
  const store = createAppStore(repo, { now: () => new Date(2026, 10, 26, 9, 0, 0) });
  store.getState().init();
  return store;
}

describe('habit detail route', () => {
  it.each(['completed', 'archived'] as const)('is read only for a %s habit', async (status) => {
    await renderWithProviders(<HabitDetailScreen />, { store: storeWithStatus(status) });
    expect(screen.getByText(/Read/)).toBeTruthy();
    expect(screen.queryByLabelText('Edit')).toBeNull();
    expect(screen.queryByTestId('detail-log')).toBeNull();
  });

  it('keeps Edit and the log button for an active habit', async () => {
    await renderWithProviders(<HabitDetailScreen />, { store: storeWithStatus('active') });
    expect(screen.getByLabelText('Edit')).toBeTruthy();
    expect(screen.getByTestId('detail-log')).toBeTruthy();
  });

  it('opens the amount entry when the link asks to log', async () => {
    mockParams = { id: 'read', log: '1' };
    await renderWithProviders(<HabitDetailScreen />, { store: storeWithStatus('active') });
    expect(screen.getByText('Add an amount')).toBeTruthy();
    mockParams = { id: 'read' };
  });

  it('does not open the amount entry for a read-only habit', async () => {
    mockParams = { id: 'read', log: '1' };
    await renderWithProviders(<HabitDetailScreen />, { store: storeWithStatus('archived') });
    expect(screen.queryByTestId('sheet')).toBeNull();
    mockParams = { id: 'read' };
  });
});
