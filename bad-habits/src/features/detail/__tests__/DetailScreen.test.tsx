import { act, fireEvent, screen } from '@testing-library/react-native';
import type { StoreApi } from 'zustand';
import type { Habit, LogEntry, Revision } from '@/domain/types';
import { createAppStore, type AppState } from '@/state/store';
import { dailyLogs, makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { DetailScreen } from '../DetailScreen';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useIsFocused: () => true,
}));

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };
const WHY = 'So I finally finish the books I buy';

function storeWith(
  habit: Partial<Habit>,
  revision: Partial<Revision>,
  logs: LogEntry[] = [],
): StoreApi<AppState> {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({
      id: 'read',
      why: WHY,
      identity: 'I am a reader',
      createdOn: '2026-11-26',
      ...habit,
    }),
    makeRevision({ habitId: 'read', ...revision }),
    null,
  );
  for (const l of logs) repo.addLog({ ...l, habitId: 'read' });
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

beforeEach(() => jest.clearAllMocks());

describe('DetailScreen', () => {
  it('shows the why, the identity and the journey position', async () => {
    const store = storeWith(
      { createdOn: '2026-11-20' },
      {},
      dailyLogs('2026-11-20', '2026-11-25', 6),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByText(WHY)).toBeTruthy();
    expect(screen.getByText('I am a reader')).toBeTruthy();
    expect(screen.getByText('Started Nov 20 · level 1 of 5')).toBeTruthy();
    expect(screen.getByText('You are here')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Read' })).toBeTruthy();
    expect(screen.getByTestId('habit-icon-book-open', { hidden: true })).toBeTruthy();
  });

  it('reads level 2 of 5 after the first level-up', async () => {
    const store = storeWith(
      { createdOn: '2026-11-05' },
      {},
      dailyLogs('2026-11-05', '2026-11-25', 30),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByText('Started Nov 5 · level 2 of 5')).toBeTruthy();
  });

  it('labels the next-level meter with the good days so far', async () => {
    // Good 8-25: the 14th good day (Nov 21) levels up, four more follow.
    const store = storeWith(
      { createdOn: '2026-11-08' },
      {},
      dailyLogs('2026-11-08', '2026-11-25', 30),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByLabelText('4 of 14 good days toward the next level')).toBeTruthy();
    expect(screen.getByText('1 miss allowed')).toBeTruthy();
  });

  it('shows the kind note with the why after a closed miss', async () => {
    const store = storeWith(
      { createdOn: '2026-11-05' },
      {},
      dailyLogs('2026-11-05', '2026-11-24', 30),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByText('Missed yesterday. Today keeps your streak alive.')).toBeTruthy();
    expect(screen.getAllByText(WHY).length).toBe(2);
  });

  it('says the allowed miss is used instead of hiding it', async () => {
    const store = storeWith(
      { createdOn: '2026-11-05' },
      {},
      dailyLogs('2026-11-05', '2026-11-24', 30),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByText('Miss used. Today counts.')).toBeTruthy();
    expect(screen.queryByText('1 miss allowed')).toBeNull();
  });

  it('uses the week wording for the used miss on a weekly habit', async () => {
    const store = storeWith({ createdOn: '2026-11-02', period: 'week' }, { finalGoal: 300 }, [
      makeLog('2026-11-04', 60),
      makeLog('2026-11-10', 60),
    ]);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByText('Miss used. This week counts.')).toBeTruthy();
  });

  it('shows the fresh-start note after the counter resets', async () => {
    const store = storeWith(
      { createdOn: '2026-11-05' },
      {},
      dailyLogs('2026-11-05', '2026-11-23', 30),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(
      screen.getByText('Fresh start on this level. One good day gets you going.'),
    ).toBeTruthy();
    expect(screen.getAllByText(WHY).length).toBe(2);
    expect(screen.queryByText('1 miss allowed')).toBeNull();
  });

  it('names the lower target after a level drop instead of streak wording', async () => {
    const store = storeWith(
      { createdOn: '2026-11-05' },
      {},
      dailyLogs('2026-11-05', '2026-11-22', 30),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(
      screen.getByText('Stepping back to 6 min for now. Small steps still count.'),
    ).toBeTruthy();
    expect(screen.queryByText('Missed yesterday. Today keeps your streak alive.')).toBeNull();
  });

  it('moves the calendar with the month arrows', async () => {
    const store = storeWith({}, {});
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByText('November 2026')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Next month'));
    expect(screen.getByText('December 2026')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Previous month'));
    await fireEvent.press(screen.getByLabelText('Previous month'));
    expect(screen.getByText('October 2026')).toBeTruthy();
  });

  it('opens the editor and logs from the period box', async () => {
    const store = storeWith({}, {});
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    await fireEvent.press(screen.getByLabelText('Edit'));
    expect(mockPush).toHaveBeenCalledWith('/habit/read/edit');
    await fireEvent.press(screen.getByTestId('detail-log'));
    await fireEvent.changeText(screen.getByLabelText('Minutes'), '12');
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    expect(store.getState().bundles.read.logs.map((l) => l.value)).toEqual([12]);
  });

  it('remembers the tapped day', async () => {
    const store = storeWith({}, {});
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    await fireEvent.press(screen.getByTestId('day-2026-11-26'));
    expect(screen.getByTestId('day-2026-11-26').props.accessibilityState).toMatchObject({
      selected: true,
    });
  });

  it('labels day cells with their state, today and not-counted', async () => {
    const store = storeWith({ createdOn: '2026-11-05' }, {}, [
      ...dailyLogs('2026-11-05', '2026-11-07', 30),
      ...dailyLogs('2026-11-09', '2026-11-25', 30),
    ]);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByTestId('day-2026-11-08').props.accessibilityLabel).toBe(
      'November 8, missed',
    );
    expect(screen.getByTestId('day-2026-11-26').props.accessibilityLabel).toContain('today');
    expect(screen.getByTestId('day-2026-11-02').props.accessibilityLabel).toBe(
      'November 2, not counted',
    );
  });

  it('marks a closed week on a weekly habit', async () => {
    const weekly = storeWith(
      { period: 'week', createdOn: '2026-11-02', measure: 'count' },
      { finalGoal: 4 },
      [makeLog('2026-11-03', 3), makeLog('2026-11-04', 3)],
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store: weekly });
    expect(screen.getAllByTestId('result-row-good').length).toBeGreaterThan(0);
  });

  it('marks a closed month on a monthly habit', async () => {
    const monthly = storeWith(
      { period: 'month', createdOn: '2026-09-01', measure: 'count' },
      { finalGoal: 4 },
      [makeLog('2026-10-03', 4)],
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store: monthly });
    await fireEvent.press(screen.getByLabelText('Previous month'));
    expect(screen.getByTestId('result-month-good')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Previous month'));
    expect(screen.getByTestId('result-month-miss')).toBeTruthy();
  });

  it('hides Edit and the log button when read only', async () => {
    const store = storeWith({}, {});
    await renderWithProviders(<DetailScreen habitId="read" readOnly />, { store });
    expect(screen.queryByLabelText('Edit')).toBeNull();
    expect(screen.queryByTestId('detail-log')).toBeNull();
    expect(screen.getByText(WHY)).toBeTruthy();
  });

  it('descends for a cut-down habit', async () => {
    const store = storeWith(
      { name: 'Drinks', measure: 'count', kind: 'cut_down' },
      { finalGoal: null, startPercent: null, baseline: 10, limit: 0 },
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    const heights = [0, 1, 2, 3, 4].map(
      (i) => (screen.getByTestId(`step-${i}`).props.style as { height: number }).height,
    );
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
    expect(new Set(heights).size).toBe(5);
  });

  it('shows overall progress for a fixed habit with a final total', async () => {
    const store = storeWith(
      { kind: 'fixed', measure: 'money', period: 'week', name: 'Save', createdOn: '2026-11-05' },
      { finalGoal: null, startPercent: null, target: 10000, finalTotal: 200000 },
      [makeLog('2026-11-10', 64000)],
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByText('€640 of €2,000 · ~14 weeks left')).toBeTruthy();
    expect(screen.queryByTestId('step-0')).toBeNull();
  });

  it('renders the not-found state for a missing habit and when it is deleted', async () => {
    const store = storeWith({}, {});
    const view = await renderWithProviders(<DetailScreen habitId="nope" />, { store });
    expect(screen.getByText('This habit could not be found.')).toBeTruthy();
    await view.rerender(<DetailScreen habitId="read" />);
    expect(screen.getByText(WHY)).toBeTruthy();
    await act(async () => store.getState().deleteHabit('read'));
    expect(screen.getByText('This habit could not be found.')).toBeTruthy();
  });
});
