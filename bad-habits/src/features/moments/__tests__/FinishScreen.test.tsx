import { act, fireEvent, screen } from '@testing-library/react-native';
import type { StoreApi } from 'zustand';
import type { Habit, Revision } from '@/domain/types';
import { createAppStore, type AppState } from '@/state/store';
import { getAck } from '@/state/acknowledgements';
import { selectHabitState } from '@/state/selectors';
import { pendingMoment } from '../momentsModel';
import { dailyLogs, makeHabit, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { FinishScreen } from '../FinishScreen';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
  useIsFocused: () => true,
}));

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

  it('refuses a goal above what the app tracks', async () => {
    const store = storeWith({}, { finalGoal: 30 }, 30);
    const spy = jest.spyOn(store.getState(), 'chooseLevelUp');
    await renderWithProviders(<FinishScreen habitId="h" />, { store });
    await fireEvent.changeText(screen.getByDisplayValue('60'), '1441');
    await fireEvent.press(screen.getByRole('button', { name: 'Level up' }));
    expect(spy).not.toHaveBeenCalled();
    expect(
      screen.getByText("That's more than the app can track. Try a smaller number."),
    ).toBeTruthy();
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

  it('leaves no stale level-up behind once the finish is opened', async () => {
    const store = storeWith({}, { finalGoal: 30 }, 30);
    expect(selectHabitState(store.getState(), 'h').levelUpCount).toBeGreaterThan(0);
    await renderWithProviders(<FinishScreen habitId="h" />, { store });
    const state = selectHabitState(store.getState(), 'h');
    expect(getAck(store.getState(), 'h').levelUpsSeen).toBe(state.levelUpCount);
    expect(pendingMoment(state, getAck(store.getState(), 'h'))).toBeNull();
  });

  it('levels up a money habit with the typed amount in cents', async () => {
    const store = storeWith({ measure: 'money' }, { finalGoal: 3000 }, 3000);
    const spy = jest.spyOn(store.getState(), 'chooseLevelUp');
    await renderWithProviders(<FinishScreen habitId="h" />, { store });
    await fireEvent.changeText(screen.getByDisplayValue('60'), '30');
    await fireEvent.press(screen.getByRole('button', { name: 'Level up' }));
    expect(spy).not.toHaveBeenCalled();
    expect(screen.getByText('Pick a goal above €30.')).toBeTruthy();
    await fireEvent.changeText(screen.getByDisplayValue('30'), '45.50');
    await fireEvent.press(screen.getByRole('button', { name: 'Level up' }));
    expect(spy).toHaveBeenCalledWith('h', 4550);
  });

  it('keeps guarding through the store and returns to the habit', async () => {
    const store = storeWith(
      { kind: 'cut_down', measure: 'count' },
      { finalGoal: null, baseline: 10, limit: 2 },
      2,
    );
    const spy = jest.spyOn(store.getState(), 'keepGuarding');
    await renderWithProviders(<FinishScreen habitId="h" />, { store });
    await fireEvent.press(screen.getByRole('button', { name: 'Keep guarding' }));
    expect(spy).toHaveBeenCalledWith('h');
    expect(mockReplace).toHaveBeenCalledWith('/habit/h');
  });

  it('redirects a completed habit without completing it again', async () => {
    const store = storeWith({}, { finalGoal: 30 }, 30);
    store.getState().complete('h');
    const spy = jest.spyOn(store.getState(), 'complete');
    await renderWithProviders(<FinishScreen habitId="h" />, { store });
    expect(spy).not.toHaveBeenCalled();
    expect(screen.queryByText('Mark as completed')).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith('/habit/h');
  });

  it("names a count habit's unit in the journey and the goal helper", async () => {
    const store = storeWith({ measure: 'count', unit: 'pages' }, { finalGoal: 30 }, 30);
    await renderWithProviders(<FinishScreen habitId="h" />, { store });
    expect(screen.getByText(/you reached 30 pages a day\./)).toBeTruthy();
    expect(screen.getByText('Aim a little higher than 30 pages.')).toBeTruthy();
  });

  it('names amounts of one in the singular', async () => {
    const store = storeWith(
      { measure: 'count', unit: 'glasses', unitOne: 'glass' },
      { finalGoal: 1 },
      1,
    );
    await renderWithProviders(<FinishScreen habitId="h" />, { store });
    expect(screen.getByText(/you reached 1 glass a day\./)).toBeTruthy();
    expect(screen.getByText('Aim a little higher than 1 glass.')).toBeTruthy();
    expect(screen.getByText('1 glass')).toBeTruthy();
  });
});
