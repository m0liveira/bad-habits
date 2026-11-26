import { fireEvent, screen } from '@testing-library/react-native';
import type { StoreApi } from 'zustand';
import { selectHomeSections } from '@/state/selectors';
import { createAppStore, type AppState } from '@/state/store';
import { makeHabit, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { CompletedScreen } from '../CompletedScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };

function storeWith(opts: { completed?: boolean; archived?: boolean }): StoreApi<AppState> {
  const repo = createFakeRepository();
  if (opts.completed) {
    repo.createHabit(
      makeHabit({
        id: 'read',
        name: 'Read',
        status: 'completed',
        createdOn: '2026-11-05',
        why: 'To be someone who reads',
      }),
      makeRevision({ habitId: 'read', effectiveFrom: '2026-11-05' }),
      null,
    );
  }
  if (opts.archived) {
    repo.createHabit(
      makeHabit({ id: 'gym', name: 'Gym', status: 'archived', measure: 'count', period: 'week' }),
      makeRevision({ id: 'rev-gym', habitId: 'gym', finalGoal: 3, startPercent: 100 }),
      null,
    );
  }
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

describe('CompletedScreen', () => {
  beforeEach(() => mockPush.mockClear());

  it('shows a finished habit with its journey and why', async () => {
    await renderWithProviders(<CompletedScreen />, { store: storeWith({ completed: true }) });
    expect(screen.getByText('FINISHED')).toBeTruthy();
    expect(screen.getByText('📚 Read')).toBeTruthy();
    expect(screen.getByText(/^6 → 30 min · Nov 5 – [A-Z][a-z]{2} \d+ · \d+ days$/)).toBeTruthy();
    expect(screen.getByText('To be someone who reads')).toBeTruthy();
    expect(screen.queryByText('ARCHIVED')).toBeNull();
  });

  it('opens the habit and restarts it', async () => {
    await renderWithProviders(<CompletedScreen />, { store: storeWith({ completed: true }) });
    await fireEvent.press(screen.getByLabelText('Read'));
    expect(mockPush).toHaveBeenLastCalledWith('/habit/read');
    await fireEvent.press(screen.getByText('Restart'));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/habit/new',
      params: { restartFrom: 'read' },
    });
  });

  it('restores an archived habit back to Home', async () => {
    const store = storeWith({ archived: true });
    await renderWithProviders(<CompletedScreen />, { store });
    expect(screen.getByText('ARCHIVED')).toBeTruthy();
    expect(selectHomeSections(store.getState()).week).toEqual([]);
    await fireEvent.press(screen.getByText('Restore'));
    expect(screen.queryByText('Gym')).toBeNull();
    expect(selectHomeSections(store.getState()).week).toEqual(['gym']);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('shows the empty state when nothing is finished or archived', async () => {
    await renderWithProviders(<CompletedScreen />, { store: storeWith({}) });
    expect(screen.getByText('Finished habits will appear here.')).toBeTruthy();
  });
});
