import { act, fireEvent, screen } from '@testing-library/react-native';
import type { StoreApi } from 'zustand';
import type { Habit, Revision } from '@/domain/types';
import { createAppStore, type AppState } from '@/state/store';
import { getAck } from '@/state/acknowledgements';
import { dailyLogs, makeHabit, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { FinishScreen } from '../FinishScreen';

const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace, back: mockBack }) }));

const clock = { now: () => new Date(2027, 1, 15, 9, 0, 0) };

function storeWith(
  habit: Partial<Habit>,
  revision: Partial<Revision>,
  value: number,
): StoreApi<AppState> {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'h', why: 'To be a reader', createdOn: '2026-11-05', ...habit }),
    makeRevision({ habitId: 'h', effectiveFrom: '2026-11-05', ...revision }),
    null,
  );
  for (const l of dailyLogs('2026-11-05', '2027-02-14', value, 'h')) repo.addLog(l);
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

beforeEach(() => jest.clearAllMocks());

describe('FinishScreen', () => {
  it('offers a prefilled level-up and completion for a build-up habit', async () => {
    const store = storeWith({}, { finalGoal: 30 }, 30);
    await renderWithProviders(<FinishScreen habitId="h" />, { store });
    expect(screen.getByText('Level up')).toBeTruthy();
    expect(screen.getByDisplayValue('60')).toBeTruthy();
    expect(screen.getByText('Mark as completed')).toBeTruthy();
    expect(screen.getByText('To be a reader')).toBeTruthy();
    expect(getAck(store.getState(), 'h').finishSeen).toBe(true);
  });

  it('levels up with the edited goal and returns to the habit', async () => {
    const store = storeWith({}, { finalGoal: 30 }, 30);
    const spy = jest.spyOn(store.getState(), 'chooseLevelUp');
    await renderWithProviders(<FinishScreen habitId="h" />, { store });
    await fireEvent.changeText(screen.getByDisplayValue('60'), '45');
    await fireEvent.press(screen.getByRole('button', { name: 'Level up' }));
    expect(spy).toHaveBeenCalledWith('h', 45);
    expect(mockReplace).toHaveBeenCalledWith('/habit/h');
  });

  it('refuses a goal that is not above the current one', async () => {
    const store = storeWith({}, { finalGoal: 30 }, 30);
    const spy = jest.spyOn(store.getState(), 'chooseLevelUp');
    await renderWithProviders(<FinishScreen habitId="h" />, { store });
    await fireEvent.changeText(screen.getByDisplayValue('60'), '30');
    await fireEvent.press(screen.getByRole('button', { name: 'Level up' }));
    expect(spy).not.toHaveBeenCalled();
    expect(screen.getByText('Pick a goal above 30 min.')).toBeTruthy();
  });

  it('offers keep guarding and no level up for a cut-down habit', async () => {
    const store = storeWith(
      { kind: 'cut_down', measure: 'count' },
      { finalGoal: null, baseline: 10, limit: 2 },
      2,
    );
    await renderWithProviders(<FinishScreen habitId="h" />, { store });
    expect(screen.getByText('Keep guarding')).toBeTruthy();
    expect(screen.queryByText('Level up')).toBeNull();
  });

  it('completes the habit once and goes to Completed', async () => {
    const store = storeWith({}, { finalGoal: 30 }, 30);
    await renderWithProviders(<FinishScreen habitId="h" />, { store });
    const button = screen.getByRole('button', { name: 'Mark as completed' });
    await act(async () => {
      await fireEvent.press(button);
      await fireEvent.press(button);
    });
    expect(store.getState().bundles.h.habit.status).toBe('completed');
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/completed');
  });

  it('falls back to the detail when no choice is waiting', async () => {
    const store = storeWith({}, { finalGoal: 30 }, 1);
    await renderWithProviders(<FinishScreen habitId="h" />, { store });
    expect(mockReplace).toHaveBeenCalledWith('/habit/h');
    await renderWithProviders(<FinishScreen habitId="missing" />, { store });
    expect(screen.getByText('This habit could not be found.')).toBeTruthy();
  });
});
