import { act, fireEvent, screen } from '@testing-library/react-native';
import type { StoreApi } from 'zustand';
import type { Habit, Revision } from '@/domain/types';
import { createAppStore, type AppState } from '@/state/store';
import { makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { HomeScreen } from '../HomeScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useIsFocused: () => true,
}));

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) }; // Thursday

function seededStore(opts: { finalTotal?: number } = {}): StoreApi<AppState> {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'read', name: 'Read', createdOn: '2026-11-26' }),
    makeRevision({ habitId: 'read' }),
    null,
  );
  repo.addLog(makeLog('2026-11-26', 6, 'read'));
  repo.createHabit(
    makeHabit({
      id: 'gym',
      name: 'Gym',
      icon: 'dumbbell',
      measure: 'count',
      period: 'week',
      createdOn: '2026-11-23',
      sortOrder: 1,
    }),
    makeRevision({ id: 'rev-gym', habitId: 'gym', finalGoal: 3, startPercent: 100 }),
    null,
  );
  repo.addLog(makeLog('2026-11-24', 1, 'gym'));
  repo.createHabit(
    makeHabit({
      id: 'save',
      name: 'Save',
      kind: 'fixed',
      measure: 'money',
      period: 'month',
      createdOn: '2026-11-01',
      sortOrder: 2,
    }),
    makeRevision({
      id: 'rev-save',
      habitId: 'save',
      finalGoal: null,
      startPercent: null,
      target: 20000,
      endless: opts.finalTotal === undefined,
      finalTotal: opts.finalTotal ?? null,
    }),
    null,
  );
  repo.addLog(makeLog('2026-11-02', 5000, 'save'));
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

function singleHabitStore(habit: Partial<Habit>, revision: Partial<Revision>): StoreApi<AppState> {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ createdOn: '2026-11-26', ...habit }),
    makeRevision({ habitId: habit.id, ...revision }),
    null,
  );
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

beforeEach(() => mockPush.mockClear());

describe('HomeScreen', () => {
  it('shows the header, date and the three sections in order', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    expect(screen.getByText('My habits')).toBeTruthy();
    expect(screen.getByText('Thursday, Nov 26')).toBeTruthy();
    const headers = screen
      .getAllByText(/^(Today|This week|This month)$/)
      .map((n) => n.props.children);
    expect(headers).toEqual(['Today', 'This week', 'This month']);
    expect(screen.getByText('1/1 done')).toBeTruthy();
    expect(screen.getByText('ends Sun')).toBeTruthy();
    expect(screen.getByText('ends Nov 30')).toBeTruthy();
    expect(screen.getByTestId('habit-icon-dumbbell', { hidden: true })).toBeTruthy();
  });

  it('logs +1 from the card button and updates its text', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    expect(screen.getByText('1 / 3')).toBeTruthy();
    expect(screen.getByText('2 more this week')).toBeTruthy();
    expect(screen.getByText('33% of 3 / wk')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Log 1 for Gym. 1 of 3 this week.'));
    expect(screen.getByText('2 / 3')).toBeTruthy();
    expect(screen.getByText('1 more this week')).toBeTruthy();
    expect(screen.getByText('67% of 3 / wk')).toBeTruthy();
  });

  it('lets a met daily minutes habit log more through the amount sheet', async () => {
    const store = seededStore();
    await renderWithProviders(<HomeScreen />, { store });
    await fireEvent.press(screen.getByLabelText('Log an amount for Read. 6 min of 6 min today.'));
    await fireEvent.changeText(screen.getByLabelText('Minutes'), '10');
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    expect(
      store
        .getState()
        .bundles.read.logs.map((l) => l.value)
        .sort((a, b) => a - b),
    ).toEqual([6, 10]);
  });

  it('opens the amount sheet for money and logs cents', async () => {
    const store = seededStore();
    await renderWithProviders(<HomeScreen />, { store });
    await fireEvent.press(screen.getByLabelText(/^Log an amount for Save/));
    await fireEvent.changeText(screen.getByLabelText('Amount (EUR)'), '12,50');
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    const logs = store.getState().bundles.save.logs;
    expect(logs.map((l) => l.value)).toContain(1250);
    expect(screen.getByText('€62.50 / €200')).toBeTruthy();
    expect(screen.getByText('€137.50 more this month')).toBeTruthy();
  });

  it('shows the empty state with a way to add a habit', async () => {
    await renderWithProviders(<HomeScreen />);
    expect(screen.getByText('No habits yet')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add your first habit' }));
    expect(mockPush).toHaveBeenCalledWith('/habit/new');
  });

  it('opens the add form from the header button', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    await fireEvent.press(screen.getByLabelText('Add a habit'));
    expect(mockPush).toHaveBeenCalledWith('/habit/new');
  });

  it('opens the detail screen when a card is pressed', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    await fireEvent.press(screen.getByLabelText('Gym'));
    expect(mockPush).toHaveBeenCalledWith('/habit/gym');
  });

  it('shows the finish banner and opens the finish screen', async () => {
    const store = seededStore({ finalTotal: 25000 });
    store.getState().logEntry('save', 20000);
    await renderWithProviders(<HomeScreen />, { store });
    expect(screen.getByText("Goal reached. Choose what's next.")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockPush).toHaveBeenCalledWith('/habit/save/finish');
  });
  it('shows a kind note with the why after a cut-down log', async () => {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({
        id: 'drinks',
        name: 'Drinks',
        kind: 'cut_down',
        measure: 'count',
        createdOn: '2026-11-26',
        why: 'More energy',
      }),
      makeRevision({
        habitId: 'drinks',
        finalGoal: null,
        startPercent: null,
        baseline: 5,
        limit: 0,
      }),
      null,
    );
    const store = createAppStore(repo, clock);
    store.getState().init();
    await renderWithProviders(<HomeScreen />, { store });
    await fireEvent.press(screen.getByLabelText(/^Log 1 for Drinks/));
    expect(
      screen.getByText('Logged. A slip is just information, not a failure. More energy'),
    ).toBeTruthy();
    expect(screen.getByText('1 / 4 max')).toBeTruthy();
    expect(screen.getByText('3 left today')).toBeTruthy();
    expect(screen.getByText('20% toward 0')).toBeTruthy();
  });
  it('survives a habit being deleted while Home is mounted', async () => {
    const store = seededStore();
    await renderWithProviders(<HomeScreen />, { store });
    await act(async () => {
      store.getState().deleteHabit('gym');
    });
    expect(screen.queryByText('Gym')).toBeNull();
    expect(screen.getByText('Read')).toBeTruthy();
  });

  it('logs a daily check habit once even when pressed twice', async () => {
    const store = singleHabitStore(
      { id: 'floss', name: 'Floss', kind: 'fixed', measure: 'check' },
      { finalGoal: null, startPercent: null, target: 1, endless: true },
    );
    await renderWithProviders(<HomeScreen />, { store });
    await fireEvent.press(screen.getByTestId('quick-log-floss'));
    await fireEvent.press(screen.getByTestId('quick-log-floss'));
    expect(store.getState().bundles.floss.logs.map((l) => l.value)).toEqual([1]);
  });

  it('asks for the minutes of a daily minutes habit instead of logging the target', async () => {
    const store = singleHabitStore({ id: 'read', name: 'Read' }, {});
    await renderWithProviders(<HomeScreen />, { store });
    await fireEvent.press(screen.getByTestId('quick-log-read'));
    expect(store.getState().bundles.read.logs).toHaveLength(0);
    expect(screen.getByLabelText('Minutes')).toBeTruthy();
  });

  it('opens the amount sheet for cut-down minutes and does not log the target', async () => {
    const store = singleHabitStore(
      { id: 'scroll', name: 'Scrolling', kind: 'cut_down', measure: 'minutes' },
      { finalGoal: null, startPercent: null, baseline: 60, limit: 0 },
    );
    await renderWithProviders(<HomeScreen />, { store });
    await fireEvent.press(screen.getByTestId('quick-log-scroll'));
    expect(store.getState().bundles.scroll.logs).toHaveLength(0);
    expect(screen.getByLabelText('Minutes')).toBeTruthy();
  });

  it('hides a cut-down-only day section count and never shows the why on cards', async () => {
    const store = singleHabitStore(
      { id: 'drinks', name: 'Drinks', kind: 'cut_down', measure: 'count', why: 'More energy' },
      { finalGoal: null, startPercent: null, baseline: 5, limit: 0 },
    );
    await renderWithProviders(<HomeScreen />, { store });
    expect(screen.queryByText(/done$/)).toBeNull();
    expect(screen.queryByText('More energy')).toBeNull();
  });
});
