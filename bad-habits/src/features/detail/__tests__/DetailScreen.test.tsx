import { StyleSheet } from 'react-native';
import { act, fireEvent, screen } from '@testing-library/react-native';
import type { StoreApi } from 'zustand';
import type { Habit, LogEntry, Revision } from '@/domain/types';
import { createAppStore, type AppState } from '@/state/store';
import { typography } from '@/theme/tokens';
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

/** Every pan built so far, with the callbacks and settings it was given. */
type MockPan = {
  onStart?: (e: { x: number; y: number }) => void;
  onEnd?: (e: { x: number; y: number }, ok: boolean) => void;
  enabled?: boolean;
  activateAfterLongPress?: number;
};
const mockPans: MockPan[] = [];
jest.mock('react-native-gesture-handler', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const newPan = (): object => {
    const pan: Record<string, unknown> = {};
    mockPans.push(pan);
    const chain: object = new Proxy(
      {},
      {
        get: (_t, key: string) => (value?: unknown) => {
          pan[key] = value;
          return chain;
        },
      },
    );
    return chain;
  };
  return {
    GestureHandlerRootView: View,
    GestureDetector: ({ children }: { children?: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
    Gesture: { Pan: newPan },
  };
});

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
    expect(screen.getByText('Started Nov 20')).toBeTruthy();
    expect(screen.getByText('Level 1 / 5')).toBeTruthy();
    expect(screen.getByLabelText('Level 1: 6 min, you are here')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Read' })).toBeTruthy();
    expect(screen.getByTestId('habit-icon-book-open', { hidden: true })).toBeTruthy();
  });

  it('keeps a long title on one line, as a header', async () => {
    const name = 'Morning mindfulness meditation and yoga';
    await renderWithProviders(<DetailScreen habitId="read" />, { store: storeWith({ name }, {}) });
    expect(screen.getByRole('header', { name }).props).toMatchObject({
      numberOfLines: 1,
      ellipsizeMode: 'tail',
    });
  });

  it('shows sections in the agreed order', async () => {
    const store = storeWith(
      { createdOn: '2026-11-20', why: 'Why text' },
      {},
      dailyLogs('2026-11-20', '2026-11-25', 6),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    const text = JSON.stringify(screen.toJSON());
    const order = ['Why text', 'Today', 'Started Nov 20', 'Next level', 'History', 'Streak 6 days'];
    const at = order.map((s) => text.indexOf(`"${s}"`));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it('drops You are here and the separate miss card', async () => {
    const store = storeWith(
      { createdOn: '2026-11-05' },
      {},
      dailyLogs('2026-11-05', '2026-11-24', 30),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.queryByText('You are here')).toBeNull();
    expect(screen.queryByText('1 miss allowed')).toBeNull();
    expect(screen.queryByText('Missed yesterday. Today keeps your streak alive.')).toBeNull();
    expect(screen.getAllByText(WHY).length).toBe(1);
  });

  it('reads level 2 / 5 after the first level-up', async () => {
    const store = storeWith(
      { createdOn: '2026-11-05' },
      {},
      dailyLogs('2026-11-05', '2026-11-25', 30),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByText('Started Nov 5')).toBeTruthy();
    expect(screen.getByText('Level 2 / 5')).toBeTruthy();
  });

  it('counts the good days toward the next level and explains them', async () => {
    // Good 8-25: the 14th good day (Nov 21) levels up, four more follow.
    const store = storeWith(
      { createdOn: '2026-11-08' },
      {},
      dailyLogs('2026-11-08', '2026-11-25', 30),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByText('4 / 14 good days')).toBeTruthy();
    expect(screen.getByLabelText('4 of 14 good days toward the next level')).toBeTruthy();
    expect(screen.getAllByTestId('meter-segment-filled')).toHaveLength(4);
    expect(screen.getAllByTestId('meter-segment-empty')).toHaveLength(10);
    expect(
      screen.getByText(
        "10 more good days and you move up to 18 min. Missing one day won't reset this.",
      ),
    ).toBeTruthy();
  });

  it('folds the used miss into the next-level sentence on a weekly habit', async () => {
    const store = storeWith({ createdOn: '2026-11-02', period: 'week' }, { finalGoal: 300 }, [
      makeLog('2026-11-04', 60),
      makeLog('2026-11-10', 60),
    ]);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByText('This week')).toBeTruthy();
    expect(
      screen.getByText('Miss used, this week counts. 2 more good weeks to 120 min.'),
    ).toBeTruthy();
  });

  it('shows the fresh-start sentence after the counter resets', async () => {
    const store = storeWith(
      { createdOn: '2026-11-05' },
      {},
      dailyLogs('2026-11-05', '2026-11-23', 30),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(
      screen.getByText('Fresh start on this level. One good day gets you going.'),
    ).toBeTruthy();
  });

  it('names the lower target after a level drop', async () => {
    const store = storeWith(
      { createdOn: '2026-11-05' },
      {},
      dailyLogs('2026-11-05', '2026-11-22', 30),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(
      screen.getByText('Stepping back to 6 min for now. Small steps still count.'),
    ).toBeTruthy();
  });

  it('edits and deletes today’s entries in place', async () => {
    const store = storeWith({}, {}, [makeLog('2026-11-26', 6)]);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    const field = screen.getByLabelText('Edit entry 6 min');
    await fireEvent.changeText(field, '9');
    await fireEvent(field, 'blur');
    expect(store.getState().bundles.read.logs.map((l) => l.value)).toEqual([9]);
    await fireEvent.press(screen.getByLabelText('Delete entry 9 min'));
    expect(store.getState().bundles.read.logs).toEqual([]);
    expect(screen.queryByLabelText('Delete entry 9 min')).toBeNull();
    expect(screen.getByText('Undo')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(store.getState().bundles.read.logs.map((l) => l.value)).toEqual([9]);
  });

  it('keeps an edit made in the day sheet when the inline field is focused and left', async () => {
    const store = storeWith({}, {}, [makeLog('2026-11-26', 6)]);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    await fireEvent.press(screen.getByTestId('day-2026-11-26'));
    const [inline, inSheet] = screen.getAllByLabelText('Edit entry 6 min');
    await fireEvent.changeText(inSheet, '9');
    await fireEvent.press(screen.getByText('Update'));
    expect(store.getState().bundles.read.logs.map((l) => l.value)).toEqual([9]);
    const synced = screen.getAllByLabelText('Edit entry 9 min')[0];
    expect(synced).toBe(inline);
    expect(synced.props.value).toBe('9');
    await fireEvent(synced, 'focus');
    await fireEvent(synced, 'blur');
    expect(store.getState().bundles.read.logs.map((l) => l.value)).toEqual([9]);
  });

  it('lists a Yes/No entry with delete only and offers Undo', async () => {
    const store = storeWith(
      { measure: 'check', kind: 'fixed' },
      { finalGoal: null, startPercent: null, target: 1, endless: true },
      [makeLog('2026-11-26', 1)],
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.queryByLabelText(/^Edit entry/)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Delete entry done'));
    expect(store.getState().bundles.read.logs).toEqual([]);
    expect(screen.queryByLabelText('Delete entry done')).toBeNull();
    expect(screen.getByText('Undo')).toBeTruthy();
  });

  const checkRevision = { finalGoal: null, startPercent: null, target: 1, endless: true };

  it('the Today box toggles a yes/no habit and offers Undo', async () => {
    const store = storeWith({ measure: 'check', kind: 'fixed' }, checkRevision);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    await fireEvent.press(screen.getByTestId('detail-log'));
    const marked = store.getState().bundles.read.logs;
    expect(marked).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('detail-log'));
    expect(store.getState().bundles.read.logs).toEqual([]);
    expect(screen.getByText('Entry deleted')).toBeTruthy();
    expect(screen.getAllByTestId('snackbar')).toHaveLength(1);
    await fireEvent.press(screen.getByText('Undo'));
    expect(store.getState().bundles.read.logs).toEqual(marked);
    expect(screen.queryByTestId('snackbar')).toBeNull();
  });

  it('marking and undoing twice still says one entry', async () => {
    const store = storeWith({ measure: 'check', kind: 'fixed' }, checkRevision);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    for (let i = 0; i < 4; i++) await fireEvent.press(screen.getByTestId('detail-log'));
    expect(screen.getByText('Entry deleted')).toBeTruthy();
    expect(screen.queryByText('2 entries deleted')).toBeNull();
    await fireEvent.press(screen.getByText('Undo'));
    expect(store.getState().bundles.read.logs).toHaveLength(1);
  });

  it('the Undo notice goes away once the habit is marked again', async () => {
    const store = storeWith({ measure: 'check', kind: 'fixed' }, checkRevision);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    for (let i = 0; i < 2; i++) await fireEvent.press(screen.getByTestId('detail-log'));
    expect(screen.getByText('Undo')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('detail-log'));
    const [again] = store.getState().bundles.read.logs;
    expect(again).toBeTruthy();
    expect(screen.queryByTestId('snackbar')).toBeNull();
    // Nor does it come back when the new mark is removed by another path.
    await act(async () => {
      store.getState().deleteLog('read', again.id);
    });
    expect(screen.queryByTestId('snackbar')).toBeNull();
  });

  it('the notice counts only what it can restore', async () => {
    const logs = [makeLog('2026-11-26', 1, 'read'), makeLog('2026-11-26', 1, 'read')];
    const store = storeWith(
      { measure: 'check', kind: 'fixed' },
      { ...checkRevision, target: 3 },
      logs,
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    await fireEvent.press(screen.getAllByLabelText('Delete entry done')[0]);
    let mark: LogEntry | undefined;
    await act(async () => {
      mark = store.getState().logEntry('read', 1);
    });
    // The rows are in the order the entries were made.
    const row = [...store.getState().bundles.read.logs]
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .findIndex((l) => l.id === logs[1].id);
    await fireEvent.press(screen.getAllByLabelText('Delete entry done')[row]);
    expect(store.getState().bundles.read.logs).toEqual([mark]);
    expect(screen.getByText('Entry deleted')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    const restored = store.getState().bundles.read.logs;
    expect(restored).toHaveLength(2);
    expect(restored).toEqual(expect.arrayContaining([mark, logs[1]]));
  });

  it('the count drops while the notice shows and stays dropped', async () => {
    const logs = [makeLog('2026-11-10', 1, 'read'), makeLog('2026-11-12', 1, 'read')];
    const store = storeWith(
      { measure: 'check', kind: 'fixed', createdOn: '2026-11-01' },
      checkRevision,
      logs,
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    for (const { date } of logs) {
      await fireEvent.press(screen.getByTestId(`day-${date}`));
      await fireEvent.press(screen.getByText('Undo done'));
    }
    expect(screen.getByText('2 entries deleted')).toBeTruthy();
    let again: LogEntry | undefined;
    await act(async () => {
      again = store.getState().logEntry('read', 1, '2026-11-10');
    });
    expect(screen.getByText('Entry deleted')).toBeTruthy();
    await act(async () => {
      store.getState().deleteLog('read', again!.id);
    });
    expect(screen.getByText('Entry deleted')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(store.getState().bundles.read.logs).toEqual([logs[1]]);
  });

  it('a non-check deletion can still be undone after new logs', async () => {
    const logs = [makeLog('2026-11-26', 6, 'read'), makeLog('2026-11-26', 9, 'read')];
    const store = storeWith({}, {}, logs);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    await fireEvent.press(screen.getByLabelText('Delete entry 6 min'));
    await act(async () => {
      store.getState().logEntry('read', 5);
    });
    expect(screen.getByText('Entry deleted')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Delete entry 9 min'));
    expect(screen.getByText('2 entries deleted')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    const values = store.getState().bundles.read.logs.map((l) => l.value);
    expect(values.sort()).toEqual([5, 6, 9]);
  });

  it('deleting the habit of a held entry does not crash and drops the notice', async () => {
    const store = storeWith({}, {}, [makeLog('2026-11-26', 6, 'read')]);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    await fireEvent.press(screen.getByLabelText('Delete entry 6 min'));
    expect(screen.getByText('Undo')).toBeTruthy();
    await act(async () => store.getState().deleteHabit('read'));
    expect(screen.getByText('This habit could not be found.')).toBeTruthy();
    expect(screen.queryByTestId('snackbar')).toBeNull();
  });

  it('the notice still leaves by itself after 5 seconds', async () => {
    jest.useFakeTimers();
    try {
      const store = storeWith({ measure: 'check', kind: 'fixed' }, checkRevision);
      await renderWithProviders(<DetailScreen habitId="read" />, { store });
      for (let i = 0; i < 2; i++) await fireEvent.press(screen.getByTestId('detail-log'));
      await act(async () => jest.advanceTimersByTime(3000));
      for (let i = 0; i < 2; i++) await fireEvent.press(screen.getByTestId('detail-log'));
      await act(async () => jest.advanceTimersByTime(4900));
      expect(screen.getByText('Entry deleted')).toBeTruthy();
      await act(async () => jest.advanceTimersByTime(100));
      expect(screen.queryByTestId('snackbar')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('undoes and restores every mark of an old yes/no habit with a higher target', async () => {
    const logs = [makeLog('2026-11-24', 1, 'read'), makeLog('2026-11-25', 1, 'read')];
    const store = storeWith(
      { measure: 'check', kind: 'fixed', period: 'week', createdOn: '2026-11-01' },
      { ...checkRevision, target: 2 },
      logs,
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    await fireEvent.press(screen.getByTestId('detail-log'));
    expect(store.getState().bundles.read.logs).toEqual([]);
    expect(screen.getByText('2 entries deleted')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(store.getState().bundles.read.logs).toEqual(logs);
  });

  it('Undo restores the one yes/no entry its bin deleted from a day with two', async () => {
    const logs = [makeLog('2026-11-26', 1, 'read'), makeLog('2026-11-26', 1, 'read')];
    const store = storeWith({ measure: 'check', kind: 'fixed' }, checkRevision, logs);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    await fireEvent.press(screen.getAllByLabelText('Delete entry done')[0]);
    expect(store.getState().bundles.read.logs).toEqual([logs[1]]);
    await fireEvent.press(screen.getByText('Undo'));
    const restored = store.getState().bundles.read.logs;
    expect(restored).toHaveLength(2);
    expect(restored).toEqual(expect.arrayContaining(logs));
  });

  it('Undo restores both yes/no entries their bins deleted in a row', async () => {
    const logs = [makeLog('2026-11-26', 1, 'read'), makeLog('2026-11-26', 1, 'read')];
    const store = storeWith({ measure: 'check', kind: 'fixed' }, checkRevision, logs);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    await fireEvent.press(screen.getAllByLabelText('Delete entry done')[0]);
    await fireEvent.press(screen.getByLabelText('Delete entry done'));
    expect(screen.getByText('2 entries deleted')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(store.getState().bundles.read.logs).toEqual(logs);
  });

  it('undoes and restores an old target-3 day with the button', async () => {
    const logs = dailyLogs('2026-11-26', '2026-11-26', 1, 'read').concat(
      makeLog('2026-11-26', 1, 'read'),
      makeLog('2026-11-26', 1, 'read'),
    );
    const store = storeWith(
      { measure: 'check', kind: 'fixed' },
      { ...checkRevision, target: 3 },
      logs,
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    await fireEvent.press(screen.getByTestId('detail-log'));
    expect(screen.getByText('3 entries deleted')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(store.getState().bundles.read.logs).toEqual(logs);
  });

  describe('one notice', () => {
    const SLIP = `Logged. A slip is just information, not a failure. ${WHY}`;
    const cutDownStore = (logs: LogEntry[] = []) =>
      storeWith(
        { kind: 'cut_down', measure: 'count' },
        { finalGoal: null, startPercent: null, baseline: 9, limit: 0 },
        logs,
      );

    it('the cut-down note still shows', async () => {
      await renderWithProviders(<DetailScreen habitId="read" />, { store: cutDownStore() });
      await fireEvent.press(screen.getByTestId('detail-log'));
      expect(screen.getByText(SLIP)).toBeTruthy();
      expect(screen.getAllByTestId('snackbar')).toHaveLength(1);
      expect(screen.queryByText('Undo')).toBeNull();
    });

    it('only one snackbar at a time: a deletion replaces the cut-down note', async () => {
      const store = cutDownStore();
      await renderWithProviders(<DetailScreen habitId="read" />, { store });
      await fireEvent.press(screen.getByTestId('detail-log'));
      const logged = store.getState().bundles.read.logs;
      await fireEvent.press(screen.getByLabelText('Delete entry 1'));
      expect(screen.getAllByTestId('snackbar')).toHaveLength(1);
      expect(screen.getByText('Entry deleted')).toBeTruthy();
      expect(screen.queryByText(SLIP)).toBeNull();
      await fireEvent.press(screen.getByText('Undo'));
      expect(store.getState().bundles.read.logs).toEqual(logged);
      expect(screen.queryByTestId('snackbar')).toBeNull();
    });

    it('only one snackbar at a time: the cut-down note replaces a deletion', async () => {
      jest.useFakeTimers();
      try {
        const store = cutDownStore([makeLog('2026-11-26', 4, 'read')]);
        await renderWithProviders(<DetailScreen habitId="read" />, { store });
        await fireEvent.press(screen.getByLabelText('Delete entry 4'));
        await act(async () => jest.advanceTimersByTime(3000));
        await fireEvent.press(screen.getByTestId('detail-log'));
        expect(screen.getAllByTestId('snackbar')).toHaveLength(1);
        expect(screen.getByText(SLIP)).toBeTruthy();
        expect(screen.queryByText('Undo')).toBeNull();
        // Its own 5 seconds, and the deletion does not come back after it.
        await act(async () => jest.advanceTimersByTime(4900));
        expect(screen.getByText(SLIP)).toBeTruthy();
        await act(async () => jest.advanceTimersByTime(100));
        expect(screen.queryByTestId('snackbar')).toBeNull();
      } finally {
        jest.useRealTimers();
      }
    });

    it('a deletion after a note says and restores only its own entry', async () => {
      const store = cutDownStore([makeLog('2026-11-26', 4, 'read')]);
      await renderWithProviders(<DetailScreen habitId="read" />, { store });
      await fireEvent.press(screen.getByLabelText('Delete entry 4'));
      await fireEvent.press(screen.getByTestId('detail-log'));
      await fireEvent.press(screen.getByLabelText('Delete entry 1'));
      expect(screen.getByText('Entry deleted')).toBeTruthy();
      await fireEvent.press(screen.getByText('Undo'));
      expect(store.getState().bundles.read.logs.map((l) => l.value)).toEqual([1]);
    });

    it("a log that isn't allowed shows a kind message", async () => {
      const store = storeWith({ createdOn: '2026-11-27' }, {});
      await renderWithProviders(<DetailScreen habitId="read" openAmount />, { store });
      await fireEvent.changeText(screen.getByLabelText('Minutes'), '10');
      await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
      expect(screen.getByText('That day cannot be logged.')).toBeTruthy();
      expect(screen.getAllByTestId('snackbar')).toHaveLength(1);
      expect(store.getState().bundles.read.logs).toEqual([]);
    });
  });

  it('lists only the open period’s entries', async () => {
    const store = storeWith({ createdOn: '2026-11-20' }, {}, [
      makeLog('2026-11-25', 7),
      makeLog('2026-11-26', 5),
    ]);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByLabelText('Edit entry 5 min')).toBeTruthy();
    expect(screen.queryByLabelText('Edit entry 7 min')).toBeNull();
  });

  it('shows the streak and best at the end', async () => {
    const store = storeWith(
      { createdOn: '2026-11-20' },
      {},
      dailyLogs('2026-11-20', '2026-11-25', 6),
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByText('Streak 6 days')).toBeTruthy();
    expect(screen.getByText('Best 6 days')).toBeTruthy();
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
    const store = storeWith({}, {}, [makeLog('2026-11-26', 6)]);
    await renderWithProviders(<DetailScreen habitId="read" readOnly />, { store });
    expect(screen.queryByLabelText('Edit')).toBeNull();
    expect(screen.queryByTestId('detail-log')).toBeNull();
    expect(screen.queryByLabelText(/^(Edit|Delete) entry/)).toBeNull();
    expect(screen.getByText(WHY)).toBeTruthy();
  });

  describe('hold to count', () => {
    const on = { x: 20, y: 20 };
    const holdable = (p: MockPan) => p.enabled === true && p.activateAfterLongPress;
    const countStore = () =>
      storeWith(
        { measure: 'count', name: 'Push-ups' },
        { finalGoal: 50, startTarget: 10, startPercent: null },
      );
    beforeEach(() => {
      jest.useFakeTimers();
      mockPans.length = 0;
    });
    afterEach(() => jest.useRealTimers());

    it('the Today box logs a held count once', async () => {
      const store = countStore();
      await renderWithProviders(<DetailScreen habitId="read" />, { store });
      const pan = [...mockPans].reverse().find(holdable);
      expect(pan).toBeDefined();
      await act(async () => pan?.onStart?.(on));
      await act(async () => jest.advanceTimersByTime(333 * 3));
      await act(async () => pan?.onEnd?.(on, true));
      expect(store.getState().bundles.read.logs.map((l) => [l.value, l.date])).toEqual([
        [4, '2026-11-26'],
      ]);
    });

    it('the read-only Detail has no hold', async () => {
      const store = countStore();
      await renderWithProviders(<DetailScreen habitId="read" readOnly />, { store });
      expect(mockPans.some(holdable)).toBe(false);
    });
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
    expect(screen.queryByText('Next level')).toBeNull();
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

  it('renders the not-found state when all data is deleted with a day sheet open', async () => {
    const store = storeWith({}, {}, [makeLog('2026-11-26', 3, 'read')]);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    await fireEvent.press(screen.getByTestId('day-2026-11-26'));
    await act(async () => {
      await store.getState().deleteAllData();
    });
    expect(screen.getByText('This habit could not be found.')).toBeTruthy();
  });

  it("names a count habit's unit on today's entries and the last step", async () => {
    const store = storeWith({ measure: 'count', unit: 'pages' }, {}, [
      makeLog('2026-11-26', 3, 'read'),
    ]);
    await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByLabelText('Delete entry 3 pages')).toBeTruthy();
    expect(screen.getByText('30 pages')).toBeTruthy();
  });

  it('names an entry, a step and a goal of one in the singular', async () => {
    const unit = { measure: 'count', unit: 'glasses', unitOne: 'glass' } as const;
    const logs = [makeLog('2026-11-26', 1, 'read')];
    const store = storeWith(unit, { finalGoal: 3 }, logs);
    const view = await renderWithProviders(<DetailScreen habitId="read" />, { store });
    expect(screen.getByLabelText('Delete entry 1 glass')).toBeTruthy();
    expect(screen.getByLabelText(/^Level 1: 1 glass\b/)).toBeTruthy();
    expect(screen.getByText(/move up to 2 glasses\./)).toBeTruthy();
    await view.unmount();
    const fixed = storeWith(
      { ...unit, kind: 'fixed' },
      { finalGoal: null, startPercent: null, target: 1, finalTotal: 1 },
      logs,
    );
    await renderWithProviders(<DetailScreen habitId="read" />, { store: fixed });
    expect(screen.getByText(/1 of 1 glass\b/)).toBeTruthy();
  });

  it('offers Share on active and completed habits, not archived ones', async () => {
    for (const status of ['active', 'completed'] as const) {
      const store = storeWith({ status }, {});
      const view = await renderWithProviders(
        <DetailScreen habitId="read" readOnly={status !== 'active'} />,
        { store },
      );
      await fireEvent.press(screen.getByLabelText('Share this habit'));
      expect(screen.getByTestId('share-qr')).toBeTruthy();
      expect(screen.getByLabelText('Send link')).toBeTruthy();
      await view.unmount();
    }
    const archived = storeWith({ status: 'archived' }, {});
    await renderWithProviders(<DetailScreen habitId="read" readOnly />, { store: archived });
    expect(screen.queryByLabelText('Share this habit')).toBeNull();
    expect(screen.queryByLabelText('Share')).toBeNull();
  });

  describe('total, share and edit', () => {
    const logs = dailyLogs('2026-11-20', '2026-11-25', 6);

    it('puts the total card before History and after Next level', async () => {
      const store = storeWith({ createdOn: '2026-11-20' }, {}, logs);
      await renderWithProviders(<DetailScreen habitId="read" />, { store });
      const text = JSON.stringify(screen.toJSON());
      const order = ['Next level', 'Total', '36 min', 'since Nov 20', 'History'];
      const at = order.map((s) => text.indexOf(`"${s}"`));
      expect(at.every((i) => i >= 0)).toBe(true);
      expect(at).toEqual([...at].sort((a, b) => a - b));
    });

    it('hides the total at zero', async () => {
      await renderWithProviders(<DetailScreen habitId="read" />, { store: storeWith({}, {}) });
      expect(screen.queryByText('Total')).toBeNull();
    });

    it('shows the total on a completed habit too', async () => {
      const store = storeWith({ createdOn: '2026-11-20', status: 'completed' }, {}, logs);
      await renderWithProviders(<DetailScreen habitId="read" readOnly />, { store });
      expect(screen.getByText('Total')).toBeTruthy();
      expect(screen.getByText('36 min')).toBeTruthy();
    });

    it('has Share as a card at the end and not in the header', async () => {
      const store = storeWith({ createdOn: '2026-11-20' }, {}, logs);
      await renderWithProviders(<DetailScreen habitId="read" />, { store });
      expect(screen.queryByLabelText('Share')).toBeNull();
      const text = JSON.stringify(screen.toJSON());
      expect(text.indexOf('"Share this habit"')).toBeGreaterThan(text.indexOf('"Streak 6 days"'));
      await fireEvent.press(screen.getByLabelText('Share this habit'));
      expect(screen.getByTestId('share-qr')).toBeTruthy();
    });

    it('draws Edit at the heading size', async () => {
      await renderWithProviders(<DetailScreen habitId="read" />, { store: storeWith({}, {}) });
      const style = StyleSheet.flatten(screen.getByText('Edit').props.style);
      expect(typography.heading.fontSize).not.toBe(typography.label.fontSize);
      expect(style.fontSize).toBe(typography.heading.fontSize);
    });
  });
});
