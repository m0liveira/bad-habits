import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import type { StoreApi } from 'zustand';
import { selectHabitState, selectHomeSections } from '@/state/selectors';
import { createAppStore, type AppState } from '@/state/store';
import type { Habit, ISODate, Revision } from '@/domain/types';
import { dailyLogs, makeDecision, makeHabit, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { CompletedScreen } from '../CompletedScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const clock = { now: () => new Date(2027, 1, 15, 9, 0, 0) };

type Repo = ReturnType<typeof createFakeRepository>;

function seedFinished(
  repo: Repo,
  o: {
    habit: Partial<Habit> & { id: string };
    revision: Partial<Revision>;
    completedOn: ISODate;
    logsTo?: ISODate;
  },
): void {
  const { id } = o.habit;
  repo.createHabit(
    makeHabit({ ...o.habit, status: 'completed' }),
    makeRevision({ habitId: id, ...o.revision }),
    null,
  );
  if (o.logsTo) {
    for (const log of dailyLogs(o.habit.createdOn ?? '2026-11-05', o.logsTo, 30, id)) {
      repo.addLog(log);
    }
  }
  repo.addDecision({ ...makeDecision('completed', o.completedOn), habitId: id });
}

function storeWith(opts: { completed?: boolean; archived?: boolean }): StoreApi<AppState> {
  const repo = createFakeRepository();
  if (opts.completed) {
    // Full marks every day: the finish lands on day 84 and the habit is completed on Feb 14.
    seedFinished(repo, {
      habit: { id: 'read', name: 'Read', createdOn: '2026-11-05', why: 'To be someone who reads' },
      revision: { effectiveFrom: '2026-11-05' },
      completedOn: '2027-02-14',
      logsTo: '2027-02-14',
    });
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

  it('shows the empty page when all data is deleted while it is mounted', async () => {
    const store = storeWith({ completed: true, archived: true });
    await renderWithProviders(<CompletedScreen />, { store });
    expect(screen.getByText('Read')).toBeTruthy();
    await act(async () => {
      await store.getState().deleteAllData();
    });
    expect(screen.queryByText('Read')).toBeNull();
    expect(screen.getByText('Finished habits will rest here.')).toBeTruthy();
  });

  it('shows a finished habit with its journey and why', async () => {
    await renderWithProviders(<CompletedScreen />, { store: storeWith({ completed: true }) });
    expect(screen.getByText('Read')).toBeTruthy();
    expect(screen.getByTestId('habit-icon-book-open', { hidden: true })).toBeTruthy();
    expect(screen.getByText('6 → 30 min · Nov 5 – Jan 27 · 84 days')).toBeTruthy();
    expect(screen.getByText('To be someone who reads')).toBeTruthy();
  });

  it('opens the habit and restarts it', async () => {
    await renderWithProviders(<CompletedScreen />, { store: storeWith({ completed: true }) });
    await fireEvent.press(screen.getByRole('button', { name: /^Read, / }));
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
    await fireEvent.press(screen.getByRole('tab', { name: /^Archived/ }));
    expect(selectHomeSections(store.getState()).week).toEqual([]);
    const before = selectHabitState(store.getState(), 'gym');
    await fireEvent.press(screen.getByText('Restore'));
    expect(screen.queryByText('Gym')).toBeNull();
    expect(selectHomeSections(store.getState()).week).toEqual(['gym']);
    const after = selectHabitState(store.getState(), 'gym');
    expect([after.levelIndex, after.currentTarget]).toEqual([
      before.levelIndex,
      before.currentTarget,
    ]);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('splits finished and archived habits into tabs', async () => {
    await renderWithProviders(<CompletedScreen />, {
      store: storeWith({ completed: true, archived: true }),
    });
    const completedTab = screen.getByRole('tab', { name: /^Completed/ });
    expect(completedTab.props.accessibilityState.selected).toBe(true);
    expect(completedTab).toHaveAccessibleName(/^Completed.*1/);
    expect(screen.getByRole('tab', { name: /^Archived.*1/ })).toBeTruthy();
    expect(screen.getByText('Restart')).toBeTruthy();
    expect(screen.queryByText('Restore')).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: /^Archived/ }));
    expect(screen.getByText('Restore')).toBeTruthy();
    expect(screen.queryByText('Restart')).toBeNull();
  });

  it('shows the shelf when a tab is empty', async () => {
    await renderWithProviders(<CompletedScreen />, { store: storeWith({ completed: true }) });
    await fireEvent.press(screen.getByRole('tab', { name: /^Archived/ }));
    expect(screen.getByText('Nothing archived. Archive a habit to pause it.')).toBeTruthy();
  });

  it('the empty list lets the empty state fill the page', async () => {
    await renderWithProviders(<CompletedScreen />, { store: storeWith({ archived: true }) });
    const page = screen.getByTestId('empty-page');
    expect(StyleSheet.flatten(page.props.contentContainerStyle).flexGrow).toBe(1);
    expect(StyleSheet.flatten(page.props.contentContainerStyle).paddingBottom).toBeGreaterThan(0);
  });

  it('shows the shelf when nothing is finished', async () => {
    await renderWithProviders(<CompletedScreen />, { store: storeWith({ archived: true }) });
    expect(screen.getByText('Finished habits will rest here.')).toBeTruthy();
  });

  it('the whole card opens the habit and Restart is a separate button', async () => {
    await renderWithProviders(<CompletedScreen />, { store: storeWith({ completed: true }) });
    const card = screen.getByTestId('completed-card-read');
    expect(card).toHaveAccessibleName(
      'Read, 6 → 30 min · Nov 5 – Jan 27 · 84 days, To be someone who reads',
    );
    // VoiceOver hides the children of an accessible element: the button must not be one of them.
    expect(within(card).queryByRole('button', { name: 'Restart Read' })).toBeNull();
    await fireEvent.press(card);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenLastCalledWith('/habit/read');
    mockPush.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Restart Read' }));
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/habit/new',
      params: { restartFrom: 'read' },
    });
  });

  it('Restart and Restore say which habit', async () => {
    await renderWithProviders(<CompletedScreen />, {
      store: storeWith({ completed: true, archived: true }),
    });
    expect(screen.getByRole('button', { name: 'Restart Read' })).toBeTruthy();
    expect(screen.getByText('Restart')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: /^Archived/ }));
    expect(screen.getByRole('button', { name: 'Restore Gym' })).toBeTruthy();
    expect(screen.getByText('Restore')).toBeTruthy();
  });

  it('the whole archived card opens the habit and Restore is a separate button', async () => {
    await renderWithProviders(<CompletedScreen />, { store: storeWith({ archived: true }) });
    await fireEvent.press(screen.getByRole('tab', { name: /^Archived/ }));
    const card = screen.getByTestId('completed-card-gym');
    expect(card).toHaveAccessibleName('Gym');
    expect(within(card).queryByRole('button', { name: 'Restore Gym' })).toBeNull();
    await fireEvent.press(card);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenLastCalledWith('/habit/gym');
    mockPush.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Restore Gym' }));
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.queryByTestId('completed-card-gym')).toBeNull();
  });

  describe('years', () => {
    function repoWithYears(): Repo {
      const repo = createFakeRepository();
      seedFinished(repo, {
        habit: { id: 'a', name: 'Alpha', createdOn: '2026-11-05' },
        revision: { effectiveFrom: '2026-11-05' },
        completedOn: '2027-01-10',
      });
      seedFinished(repo, {
        habit: { id: 'b', name: 'Beta', createdOn: '2026-11-05' },
        revision: { effectiveFrom: '2026-11-05', habitId: 'b', id: 'rev-b' },
        completedOn: '2027-02-10',
      });
      seedFinished(repo, {
        habit: { id: 'c', name: 'Gamma', createdOn: '2025-03-05' },
        revision: { effectiveFrom: '2025-03-05', habitId: 'c', id: 'rev-c' },
        completedOn: '2026-05-10',
      });
      return repo;
    }
    const storeOn = (repo: Repo): StoreApi<AppState> => {
      const store = createAppStore(repo, clock);
      store.getState().init();
      return store;
    };

    it('years are headings that close and open', async () => {
      await renderWithProviders(<CompletedScreen />, { store: storeOn(repoWithYears()) });
      const year = screen.getByRole('button', { name: '2027, 2 habits' });
      expect(year.props.accessibilityState.expanded).toBe(true);
      expect(screen.getByRole('button', { name: '2026, 1 habit' })).toBeTruthy();
      expect(screen.getByText('Beta')).toBeTruthy();
      await fireEvent.press(year);
      expect(screen.queryByText('Beta')).toBeNull();
      expect(screen.getByText('Gamma')).toBeTruthy();
      expect(
        screen.getByRole('button', { name: '2027, 2 habits' }).props.accessibilityState.expanded,
      ).toBe(false);
      await fireEvent.press(screen.getByRole('button', { name: '2027, 2 habits' }));
      expect(screen.getByText('Beta')).toBeTruthy();
    });

    it('a closed year is remembered', async () => {
      const repo = repoWithYears();
      const first = await renderWithProviders(<CompletedScreen />, { store: storeOn(repo) });
      await fireEvent.press(screen.getByRole('button', { name: '2027, 2 habits' }));
      await first.unmount();
      await renderWithProviders(<CompletedScreen />, { store: storeOn(repo) });
      expect(screen.queryByText('Beta')).toBeNull();
      expect(screen.getByText('Gamma')).toBeTruthy();
    });

    it('each tab keeps its own', async () => {
      const repo = repoWithYears();
      repo.createHabit(
        makeHabit({ id: 'z', name: 'Zed', status: 'archived', createdOn: '2027-01-02' }),
        makeRevision({ id: 'rev-z', habitId: 'z' }),
        null,
      );
      await renderWithProviders(<CompletedScreen />, { store: storeOn(repo) });
      await fireEvent.press(screen.getByRole('button', { name: '2027, 2 habits' }));
      await fireEvent.press(screen.getByRole('tab', { name: /^Archived/ }));
      expect(screen.getByText('Zed')).toBeTruthy();
      expect(
        screen.getByRole('button', { name: '2027, 1 habit' }).props.accessibilityState.expanded,
      ).toBe(true);
    });

    it('all years closed keeps the headings', async () => {
      await renderWithProviders(<CompletedScreen />, { store: storeOn(repoWithYears()) });
      await fireEvent.press(screen.getByRole('button', { name: '2027, 2 habits' }));
      await fireEvent.press(screen.getByRole('button', { name: '2026, 1 habit' }));
      expect(screen.getByRole('button', { name: '2027, 2 habits' })).toBeTruthy();
      expect(screen.getByRole('button', { name: '2026, 1 habit' })).toBeTruthy();
      expect(screen.queryByText('Alpha')).toBeNull();
      expect(screen.queryByText('Gamma')).toBeNull();
    });
  });

  describe('journey text', () => {
    async function journeyOf(
      habit: Partial<Habit>,
      revision: Partial<Revision>,
      completedOn: ISODate,
    ) {
      const repo = createFakeRepository();
      seedFinished(repo, { habit: { id: 'h', ...habit }, revision, completedOn });
      const store = createAppStore(repo, clock);
      store.getState().init();
      await renderWithProviders(<CompletedScreen />, { store });
    }

    it('stops at the completion date when there was no finish', async () => {
      await journeyOf(
        { createdOn: '2026-11-02', measure: 'count', period: 'week' },
        { finalGoal: 5, startPercent: 20 },
        '2026-11-26',
      );
      expect(screen.getByText('1 → 5 · Nov 2 – Nov 26 · 25 days')).toBeTruthy();
    });

    it('reads a cut-down habit from baseline down to the limit', async () => {
      await journeyOf(
        { createdOn: '2026-11-02', measure: 'count', kind: 'cut_down' },
        { finalGoal: null, startPercent: null, baseline: 10, limit: 0 },
        '2026-11-26',
      );
      expect(screen.getByText('8 → 0 · Nov 2 – Nov 26 · 25 days')).toBeTruthy();
    });

    it('shows money in the chosen currency', async () => {
      await journeyOf(
        { createdOn: '2026-11-02', measure: 'money', period: 'month' },
        { finalGoal: 50000, startPercent: 20 },
        '2026-11-26',
      );
      expect(screen.getByText('€100 → €500 · Nov 2 – Nov 26 · 25 days')).toBeTruthy();
    });

    it('reads a fixed habit from its monthly amount to its total', async () => {
      await journeyOf(
        { createdOn: '2026-11-02', kind: 'fixed', measure: 'money', period: 'month' },
        { finalGoal: null, startPercent: null, target: 20000, finalTotal: 100000 },
        '2026-11-26',
      );
      expect(screen.getByText('€200 → €1,000 · Nov 2 – Nov 26 · 25 days')).toBeTruthy();
    });

    it('uses the singular for a one-day journey', async () => {
      await journeyOf({ createdOn: '2026-11-26' }, {}, '2026-11-26');
      expect(screen.getByText('6 → 30 min · Nov 26 – Nov 26 · 1 day')).toBeTruthy();
    });
  });
});
