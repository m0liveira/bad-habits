import { Alert } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import type { StoreApi } from 'zustand';
import { createAppStore, type AppState } from '@/state/store';
import { makeHabit, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { HabitFormScreen } from '../HabitFormScreen';

const mockBack = jest.fn();
const mockDismissAll = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, dismissAll: mockDismissAll, replace: jest.fn() }),
}));

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };

function emptyStore(): StoreApi<AppState> {
  const store = createAppStore(createFakeRepository(), clock);
  store.getState().init();
  return store;
}

function seededStore(): StoreApi<AppState> {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'read', name: 'Read', createdOn: '2026-11-20' }),
    makeRevision({ habitId: 'read' }),
    null,
  );
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

beforeEach(() => jest.clearAllMocks());

describe('HabitFormScreen', () => {
  it('previews the ladder live', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Read');
    await fireEvent.changeText(screen.getByLabelText('Final goal'), '30');
    expect(screen.getByText('6 → 12 → 18 → 24 → 30 min/day')).toBeOnTheScreen();
    expect(screen.getByText('Level up every 14 good days · ~12 weeks')).toBeOnTheScreen();
  });

  it('limits fixed yes/no habits to a daily period', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText('Fixed'));
    await fireEvent.press(screen.getByLabelText('Yes/No'));
    expect(screen.getByLabelText('Day')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Week')).toBeNull();
    expect(screen.queryByLabelText('Month')).toBeNull();
  });

  it('shows the name error after blur', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    const name = screen.getByLabelText('Name');
    await fireEvent.changeText(name, 'Read');
    await fireEvent.changeText(name, '');
    await fireEvent(name, 'blur');
    expect(screen.getByText('Give your habit a name.')).toBeOnTheScreen();
  });

  it('renders the implementation intention sentence', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Read');
    await fireEvent.press(screen.getByLabelText('Yes'));
    await fireEvent.changeText(screen.getByLabelText('At'), '21:00');
    await fireEvent.changeText(
      screen.getByLabelText('When and where'),
      'after dinner, on the couch',
    );
    expect(screen.getByText('I will read at 21:00 after dinner, on the couch.')).toBeOnTheScreen();
  });

  it('creates the habit and goes back', async () => {
    const store = emptyStore();
    await renderWithProviders(<HabitFormScreen mode="create" />, { store });
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Read');
    await fireEvent.changeText(screen.getByLabelText('Final goal'), '30');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    const habits = Object.values(store.getState().bundles);
    expect(habits).toHaveLength(1);
    expect(habits[0].revisions[0].finalGoal).toBe(30);
    expect(mockBack).toHaveBeenCalled();
  });

  it('keeps Save disabled while the draft is invalid', async () => {
    const store = emptyStore();
    await renderWithProviders(<HabitFormScreen mode="create" />, { store });
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(Object.keys(store.getState().bundles)).toHaveLength(0);
    expect(screen.getByText('Give your habit a name.')).toBeOnTheScreen();
  });

  it('shows kind, measure and period read-only when editing', async () => {
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, {
      store: seededStore(),
    });
    expect(screen.getAllByText('To change this, create a new habit.')).toHaveLength(3);
    expect(screen.queryByLabelText('Build up')).toBeNull();
    expect(screen.getByLabelText('Name').props.value).toBe('Read');
  });

  it('confirms before deleting', async () => {
    const store = seededStore();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(alert).toHaveBeenCalled();
    expect(store.getState().bundles.read).toBeDefined();
    const buttons = alert.mock.calls[0][2] ?? [];
    const confirm = buttons.find((b) => b.style === 'destructive');
    confirm?.onPress?.();
    expect(store.getState().bundles.read).toBeUndefined();
    expect(mockDismissAll).toHaveBeenCalled();
  });

  it('archives and leaves', async () => {
    const store = seededStore();
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
    await fireEvent.press(screen.getByRole('button', { name: 'Archive' }));
    expect(store.getState().bundles.read.habit.status).toBe('archived');
    expect(mockDismissAll).toHaveBeenCalled();
  });

  it('prefills a restart from the finished habit', async () => {
    const store = seededStore();
    await renderWithProviders(<HabitFormScreen mode="restart" fromHabitId="read" />, { store });
    expect(screen.getByLabelText('Name').props.value).toBe('Read');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(Object.keys(store.getState().bundles)).toHaveLength(2);
  });
});
