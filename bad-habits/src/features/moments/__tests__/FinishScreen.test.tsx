import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import type { StoreApi } from 'zustand';
import type { Habit, Revision } from '@/domain/types';
import { createAppStore, type AppState } from '@/state/store';
import { space } from '@/theme/tokens';
import { getAck } from '@/state/acknowledgements';
import { selectHabitState } from '@/state/selectors';
import { staircaseFillMs } from '@/features/detail/Staircase';
import { hapticSuccess } from '@/lib/feedback';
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

jest.mock('@/lib/feedback', () => ({ hapticSuccess: jest.fn() }));
let mockReduced = false;
jest.mock('@/ui/motion', () => ({
  useMotion: () => ({ reduced: mockReduced, enter: mockReduced ? 120 : 300, exit: 200, log: 220 }),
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

beforeEach(() => {
  jest.clearAllMocks();
  mockReduced = false;
});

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

  describe('layout', () => {
    const buildUp = () => storeWith({}, { finalGoal: 30 }, 30);
    const cutDown = () =>
      storeWith(
        { kind: 'cut_down', measure: 'count' },
        { finalGoal: null, baseline: 10, limit: 2 },
        2,
      );
    const fixed = () =>
      storeWith(
        { kind: 'fixed', measure: 'count' },
        { finalGoal: null, startPercent: null, target: 5, finalTotal: 100, endless: false },
        5,
      );

    it.each([
      ['build_up', buildUp],
      ['cut_down', cutDown],
      ['fixed', fixed],
    ] as const)('the choices fill to the bottom (%s)', async (kind, make) => {
      await renderWithProviders(
        <SafeAreaInsetsContext.Provider value={{ top: 0, left: 0, right: 0, bottom: 48 }}>
          <FinishScreen habitId="h" />
        </SafeAreaInsetsContext.Provider>,
        { store: make() },
      );
      const content = StyleSheet.flatten(
        screen.getByTestId('finish-scroll').props.contentContainerStyle as object,
      ) as { flexGrow?: number; height?: unknown; flex?: unknown; paddingBottom?: number };
      expect(content.flexGrow).toBe(1);
      // Growing only: a fixed size would stop a long page from scrolling to its end.
      expect(content.flex).toBeUndefined();
      expect(content.height).toBeUndefined();
      // At the bottom of the screen the last button stays clear of the system bar.
      expect(content.paddingBottom).toBe(48 + space['2xl']);

      const choices = screen.getByTestId('finish-choices');
      expect(StyleSheet.flatten(choices.props.style).marginTop).toBe('auto');
      // The staircase fills the space above the choices, centred in it.
      const staircase = screen.queryByTestId('finish-staircase');
      if (kind === 'fixed') expect(staircase).toBeNull();
      else
        expect(StyleSheet.flatten(staircase!.props.style)).toMatchObject({
          flexGrow: 1,
          justifyContent: 'center',
        });
      const names = {
        build_up: ['Level up', 'Mark as completed'],
        cut_down: ['Keep guarding', 'Mark as completed'],
        fixed: ['Level up', 'Mark as completed'],
      }[kind];
      const buttons = within(choices).getAllByRole('button');
      expect(buttons).toHaveLength(names.length);
      names.forEach((name) => expect(within(choices).getByRole('button', { name })).toBeTruthy());
    });

    it('reads title, journey, why, staircase, choices', async () => {
      await renderWithProviders(<FinishScreen habitId="h" />, { store: buildUp() });
      const text = JSON.stringify(screen.toJSON());
      const order = [
        'You did it',
        'you reached 30 min a day',
        'To be a reader',
        '"step-0"',
        '"finish-choices"',
        '"Level up"',
      ];
      const at = order.map((s) => text.indexOf(s));
      expect(at.every((i) => i >= 0)).toBe(true);
      expect(at).toEqual([...at].sort((a, b) => a - b));
    });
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

  describe('success haptic', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('buzzes with the pop, not on opening', async () => {
      const store = storeWith({}, { finalGoal: 30 }, 30);
      const steps = selectHabitState(store.getState(), 'h').ladder.length;
      await renderWithProviders(<FinishScreen habitId="h" />, { store });
      expect(hapticSuccess).not.toHaveBeenCalled();
      await act(async () => {
        jest.advanceTimersByTime(staircaseFillMs(steps, 300) - 1);
      });
      expect(hapticSuccess).not.toHaveBeenCalled();
      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      expect(hapticSuccess).toHaveBeenCalledTimes(1);
    });

    it('buzzes on opening with reduced motion', async () => {
      mockReduced = true;
      const store = storeWith({}, { finalGoal: 30 }, 30);
      await renderWithProviders(<FinishScreen habitId="h" />, { store });
      expect(hapticSuccess).toHaveBeenCalledTimes(1);
    });

    it('buzzes on opening for a fixed habit', async () => {
      const store = storeWith(
        { kind: 'fixed', measure: 'count' },
        { finalGoal: null, startPercent: null, target: 5, finalTotal: 100, endless: false },
        5,
      );
      await renderWithProviders(<FinishScreen habitId="h" />, { store });
      expect(hapticSuccess).toHaveBeenCalledTimes(1);
    });

    it('does not buzz after leaving before the pop', async () => {
      const store = storeWith({}, { finalGoal: 30 }, 30);
      const view = await renderWithProviders(<FinishScreen habitId="h" />, { store });
      await view.unmount();
      await act(async () => {
        jest.advanceTimersByTime(5000);
      });
      expect(hapticSuccess).not.toHaveBeenCalled();
    });
  });
});
