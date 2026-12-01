import { act, fireEvent, screen, within } from '@testing-library/react-native';
import type { StoreApi } from 'zustand';
import type { Habit, LogEntry, Revision } from '@/domain/types';
import { selectHabitState } from '@/state/selectors';
import { createAppStore, type AppState } from '@/state/store';
import { dailyLogs, makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { DetailScreen } from '../DetailScreen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useIsFocused: () => true,
}));

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };

function storeWith(
  habit: Partial<Habit>,
  logs: LogEntry[] = [],
  revision: Partial<Revision> = {},
): StoreApi<AppState> {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'read', createdOn: '2026-11-01', ...habit }),
    makeRevision({ habitId: 'read', effectiveFrom: '2026-11-01', ...revision }),
    null,
  );
  for (const l of logs) repo.addLog({ ...l, habitId: 'read' });
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

const counter = (store: StoreApi<AppState>) => selectHabitState(store.getState(), 'read').counter;
const logsOf = (store: StoreApi<AppState>) => store.getState().bundles.read.logs;

async function openDay(store: StoreApi<AppState>, date: string) {
  await renderWithProviders(<DetailScreen habitId="read" />, { store });
  await fireEvent.press(screen.getByTestId(`day-${date}`));
}

/**
 * Two presses of one button before the app has rendered the first, like a quick double tap. Both
 * run in one `act` through the button's own handler: two `fireEvent` calls would render between.
 */
async function doublePress(name: string) {
  const { onClick } = screen.getByRole('button', { name }).props;
  await act(async () => {
    onClick({ stopPropagation: () => {} });
    onClick({ stopPropagation: () => {} });
  });
}

describe('DaySheet', () => {
  it('keeps every entry, the add field and its button inside the scrollable', async () => {
    const store = storeWith(
      {},
      [3, 4, 5, 6, 7].map((n) => makeLog('2026-11-10', n)),
    );
    await openDay(store, '2026-11-10');
    const scroll = screen.getByTestId('sheet-scroll');
    [3, 4, 5, 6, 7].forEach((n, i) => {
      expect(within(scroll).getByLabelText(`Delete entry ${n} min, ${i + 1} of 5`)).toBeTruthy();
      expect(within(scroll).getByLabelText(`Edit entry ${n} min, ${i + 1} of 5`)).toBeTruthy();
    });
    expect(within(scroll).getByRole('button', { name: 'Update' })).toBeTruthy();
  });

  it('lists the entries of the tapped day under a formatted title', async () => {
    const store = storeWith({}, [makeLog('2026-11-10', 6), makeLog('2026-11-10', 9)]);
    await openDay(store, '2026-11-10');
    expect(screen.getByText('Tuesday, November 10')).toBeTruthy();
    expect(screen.getByLabelText('Delete entry 6 min, 1 of 2')).toBeTruthy();
    expect(screen.getByLabelText('Delete entry 9 min, 2 of 2')).toBeTruthy();
  });

  it('a day with entries has no add field', async () => {
    const store = storeWith({}, [makeLog('2026-11-10', 6)]);
    await openDay(store, '2026-11-10');
    expect(screen.queryByText('Add entry')).toBeNull();
    expect(screen.getByRole('button', { name: 'Update' })).toBeTruthy();
  });

  it('deletes at once and restores from the Undo snackbar', async () => {
    const store = storeWith({}, [makeLog('2026-11-10', 6), makeLog('2026-11-10', 9)]);
    await openDay(store, '2026-11-10');
    await fireEvent.press(screen.getByLabelText('Delete entry 6 min, 1 of 2'));
    expect(logsOf(store)).toHaveLength(1);
    expect(screen.getByText('Entry deleted')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(logsOf(store)).toHaveLength(2);
    expect(screen.queryByText('Entry deleted')).toBeNull();
  });

  it('undoes several deletes made in a row with one press', async () => {
    const store = storeWith({}, [makeLog('2026-11-10', 6), makeLog('2026-11-10', 9)]);
    await openDay(store, '2026-11-10');
    await fireEvent.press(screen.getByLabelText('Delete entry 6 min, 1 of 2'));
    await fireEvent.press(screen.getByLabelText('Delete entry 9 min'));
    expect(logsOf(store)).toHaveLength(0);
    expect(screen.getByText('2 entries deleted')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(logsOf(store)).toHaveLength(2);
  });

  it('restores every entry after Undo done then the snackbar Undo', async () => {
    const store = storeWith({ measure: 'check' }, [
      makeLog('2026-11-10', 1),
      makeLog('2026-11-10', 1),
    ]);
    await openDay(store, '2026-11-10');
    await fireEvent.press(screen.getByText('Undo done'));
    expect(logsOf(store)).toHaveLength(0);
    await fireEvent.press(screen.getByText('Undo'));
    expect(logsOf(store)).toHaveLength(2);
  });

  it.each(['0', ''])('rejects editing an entry to %j without writing', async (next) => {
    const store = storeWith({}, [makeLog('2026-11-10', 6)]);
    await openDay(store, '2026-11-10');
    const field = screen.getByDisplayValue('6');
    await fireEvent.changeText(field, next);
    await fireEvent.press(screen.getByText('Update'));
    expect(screen.getByText('Enter an amount above zero.')).toBeTruthy();
    expect(logsOf(store)[0].value).toBe(6);
  });

  it('keeps the snackbar after the sheet closes', async () => {
    const store = storeWith({}, [makeLog('2026-11-10', 6)]);
    await openDay(store, '2026-11-10');
    await fireEvent.press(screen.getByLabelText('Delete entry 6 min'));
    await fireEvent.press(screen.getByTestId('sheet-user-dismiss'));
    expect(screen.queryByTestId('sheet')).toBeNull();
    expect(screen.getByText('Undo')).toBeTruthy();
  });

  it('edits an entry on submit and rejects invalid input without writing', async () => {
    const store = storeWith({}, [makeLog('2026-11-10', 6)]);
    await openDay(store, '2026-11-10');
    const field = screen.getByDisplayValue('6');
    await fireEvent.changeText(field, 'abc');
    await fireEvent(field, 'submitEditing');
    expect(screen.queryByText('Enter an amount above zero.')).toBeNull();
    await fireEvent.press(screen.getByText('Update'));
    expect(screen.getByText('Enter an amount above zero.')).toBeTruthy();
    expect(logsOf(store)[0].value).toBe(6);
    await fireEvent.changeText(field, '12');
    await fireEvent(field, 'submitEditing');
    // Done on the keyboard only puts it away: Update is the one way to save.
    expect(logsOf(store)[0].value).toBe(6);
    await fireEvent.press(screen.getByText('Update'));
    expect(logsOf(store)[0].value).toBe(12);
  });

  it('a field put back to its original text counts as untouched', async () => {
    const store = storeWith({}, [makeLog('2026-11-10', 6), makeLog('2026-11-10', 9)]);
    await openDay(store, '2026-11-10');
    const field = screen.getByDisplayValue('6');
    await fireEvent.changeText(field, '12');
    await fireEvent.changeText(field, '6');
    await act(async () => {
      store.getState().editLog('read', logsOf(store)[0].id, 8);
    });
    await fireEvent.changeText(screen.getByDisplayValue('9'), '10');
    await fireEvent.press(screen.getByText('Update'));
    expect(logsOf(store).map((l) => l.value)).toEqual([8, 10]);
  });

  describe('Update', () => {
    const two = () => storeWith({}, [makeLog('2026-11-10', 6), makeLog('2026-11-10', 9)]);
    const values = (store: StoreApi<AppState>) => logsOf(store).map((l) => l.value);

    it('Update saves every changed entry and closes', async () => {
      const store = two();
      await openDay(store, '2026-11-10');
      await fireEvent.changeText(screen.getByDisplayValue('6'), '12');
      await fireEvent.changeText(screen.getByDisplayValue('9'), '15');
      expect(values(store)).toEqual([6, 9]);
      await fireEvent.press(screen.getByText('Update'));
      expect(values(store)).toEqual([12, 15]);
      expect(screen.queryByTestId('sheet')).toBeNull();
    });

    it('blur never saves', async () => {
      const store = two();
      await openDay(store, '2026-11-10');
      const field = screen.getByDisplayValue('6');
      await fireEvent.changeText(field, '12');
      await fireEvent(field, 'blur');
      expect(values(store)).toEqual([6, 9]);
    });

    it('an unchanged Update closes and writes nothing', async () => {
      const store = two();
      await openDay(store, '2026-11-10');
      const editLogs = jest.spyOn(store.getState(), 'editLogs');
      const editLog = jest.spyOn(store.getState(), 'editLog');
      await fireEvent.press(screen.getByText('Update'));
      expect(editLogs).not.toHaveBeenCalled();
      expect(editLog).not.toHaveBeenCalled();
      expect(screen.queryByTestId('sheet')).toBeNull();
    });

    it('judges unchanged by value, not text', async () => {
      const store = storeWith({ measure: 'money' }, [makeLog('2026-11-10', 1250)]);
      await openDay(store, '2026-11-10');
      const editLogs = jest.spyOn(store.getState(), 'editLogs');
      await fireEvent.changeText(screen.getByDisplayValue('12.50'), '12.5');
      await fireEvent.press(screen.getByText('Update'));
      expect(editLogs).not.toHaveBeenCalled();
      expect(values(store)).toEqual([1250]);
      expect(screen.queryByTestId('sheet')).toBeNull();
    });

    it('only the changed entry is written', async () => {
      const store = two();
      await openDay(store, '2026-11-10');
      const editLogs = jest.spyOn(store.getState(), 'editLogs');
      await fireEvent.changeText(screen.getByDisplayValue('9'), '15');
      await fireEvent.press(screen.getByText('Update'));
      expect(editLogs).toHaveBeenCalledTimes(1);
      expect(editLogs.mock.calls[0][1]).toEqual([{ logId: logsOf(store)[1].id, value: 15 }]);
      expect(values(store)).toEqual([6, 15]);
    });

    it('one invalid field saves nothing and says why', async () => {
      const store = two();
      await openDay(store, '2026-11-10');
      await fireEvent.changeText(screen.getByDisplayValue('6'), '12');
      await fireEvent.changeText(screen.getByDisplayValue('9'), 'abc');
      await fireEvent.press(screen.getByText('Update'));
      expect(values(store)).toEqual([6, 9]);
      expect(screen.getByText('Enter an amount above zero.')).toBeTruthy();
      expect(screen.getByDisplayValue('12')).toBeTruthy();
      expect(screen.getByTestId('sheet')).toBeTruthy();
      // The message is the field's hint too, so TalkBack reads it with the field.
      expect(screen.getByLabelText('Edit entry 9 min, 2 of 2').props.accessibilityHint).toBe(
        'Enter an amount above zero.',
      );
      expect(screen.getByLabelText('Edit entry 6 min, 1 of 2').props.accessibilityHint).not.toBe(
        'Enter an amount above zero.',
      );
    });

    it('can save again after an invalid press is fixed', async () => {
      const store = two();
      await openDay(store, '2026-11-10');
      const field = screen.getByDisplayValue('9');
      await fireEvent.changeText(field, '0');
      await fireEvent.press(screen.getByText('Update'));
      await fireEvent.changeText(field, '11');
      await fireEvent.press(screen.getByText('Update'));
      expect(values(store)).toEqual([6, 11]);
    });

    it('the cap is refused with its message', async () => {
      const store = two();
      await openDay(store, '2026-11-10');
      await fireEvent.changeText(screen.getByDisplayValue('6'), '1441');
      await fireEvent.press(screen.getByText('Update'));
      expect(screen.getByText(/more than one entry can hold/)).toBeTruthy();
      expect(values(store)).toEqual([6, 9]);
    });

    it('money in cents', async () => {
      const store = storeWith({ measure: 'money' }, [makeLog('2026-11-10', 500)]);
      await openDay(store, '2026-11-10');
      await fireEvent.changeText(screen.getByDisplayValue('5'), '12.50');
      await fireEvent.press(screen.getByText('Update'));
      expect(values(store)).toEqual([1250]);
    });

    it('closing without Update discards the typing', async () => {
      const store = two();
      await openDay(store, '2026-11-10');
      await fireEvent.changeText(screen.getByDisplayValue('6'), '12');
      await fireEvent.press(screen.getByTestId('sheet-user-dismiss'));
      expect(screen.queryByTestId('sheet')).toBeNull();
      await fireEvent.press(screen.getByTestId('day-2026-11-10'));
      expect(screen.getByDisplayValue('6')).toBeTruthy();
      expect(screen.queryByDisplayValue('12')).toBeNull();
      expect(values(store)).toEqual([6, 9]);
    });

    it('typing for one day never shows on another', async () => {
      const store = storeWith({}, [makeLog('2026-11-10', 6), makeLog('2026-11-11', 8)]);
      await openDay(store, '2026-11-10');
      await fireEvent.changeText(screen.getByDisplayValue('6'), '12');
      await fireEvent.press(screen.getByTestId('sheet-user-dismiss'));
      await fireEvent.press(screen.getByTestId('day-2026-11-11'));
      expect(screen.getByDisplayValue('8')).toBeTruthy();
      expect(screen.queryByDisplayValue('12')).toBeNull();
    });

    it('deleting one entry keeps the other’s typing, and Undo still works', async () => {
      const store = two();
      await openDay(store, '2026-11-10');
      await fireEvent.changeText(screen.getByDisplayValue('9'), '20');
      await fireEvent.press(screen.getByLabelText('Delete entry 6 min, 1 of 2'));
      expect(screen.getByDisplayValue('20')).toBeTruthy();
      expect(screen.getByText('Entry deleted')).toBeTruthy();
      await fireEvent.press(screen.getByText('Undo'));
      expect(values(store)).toHaveLength(2);
    });

    it('deleting the last entry shows the add field', async () => {
      const store = storeWith({}, [makeLog('2026-11-10', 6)]);
      await openDay(store, '2026-11-10');
      await fireEvent.press(screen.getByLabelText('Delete entry 6 min'));
      expect(screen.getByText('Add entry')).toBeTruthy();
      expect(screen.queryByText('Update')).toBeNull();
    });

    it('an entry deleted elsewhere is skipped', async () => {
      const store = two();
      await openDay(store, '2026-11-10');
      await fireEvent.changeText(screen.getByDisplayValue('6'), '12');
      await fireEvent.changeText(screen.getByDisplayValue('9'), '15');
      const gone = logsOf(store)[0].id;
      await act(async () => {
        store.getState().deleteLog('read', gone);
      });
      await fireEvent.press(screen.getByText('Update'));
      expect(values(store)).toEqual([15]);
      expect(screen.queryByTestId('sheet')).toBeNull();
    });

    it('a double press saves once', async () => {
      const store = two();
      await openDay(store, '2026-11-10');
      await fireEvent.changeText(screen.getByDisplayValue('6'), '12');
      const editLogs = jest.spyOn(store.getState(), 'editLogs');
      await doublePress('Update');
      expect(editLogs).toHaveBeenCalledTimes(1);
      expect(values(store)).toEqual([12, 9]);
    });

    it('a failed save says so kindly, keeps the typing and can be retried', async () => {
      const store = two();
      await openDay(store, '2026-11-10');
      await fireEvent.changeText(screen.getByDisplayValue('6'), '12');
      jest.spyOn(store.getState(), 'editLogs').mockImplementationOnce(() => {
        throw new Error('disk');
      });
      await fireEvent.press(screen.getByText('Update'));
      expect(screen.getByText(/couldn’t save/)).toBeTruthy();
      expect(screen.getByDisplayValue('12')).toBeTruthy();
      expect(screen.getByTestId('sheet')).toBeTruthy();
      expect(values(store)).toEqual([6, 9]);
      await fireEvent.press(screen.getByText('Update'));
      expect(values(store)).toEqual([12, 9]);
      expect(screen.queryByTestId('sheet')).toBeNull();
    });

    it('works again after the sheet closes and reopens', async () => {
      const store = two();
      await openDay(store, '2026-11-10');
      await fireEvent.changeText(screen.getByDisplayValue('6'), '12');
      await fireEvent.press(screen.getByText('Update'));
      await fireEvent.press(screen.getByTestId('day-2026-11-10'));
      await fireEvent.changeText(screen.getByDisplayValue('12'), '13');
      await fireEvent.press(screen.getByText('Update'));
      expect(values(store)).toEqual([13, 9]);
    });

    it('a day without entries adds one as before', async () => {
      const store = storeWith({});
      await openDay(store, '2026-11-10');
      expect(screen.queryByText('Update')).toBeNull();
      await fireEvent.changeText(screen.getByLabelText('Minutes', { exact: false }), '7');
      await fireEvent.press(screen.getByText('Add entry'));
      expect(values(store)).toEqual([7]);
    });
  });

  it('backfills an empty past day, turning it into a hit', async () => {
    const store = storeWith({ createdOn: '2026-11-18' }, [
      ...dailyLogs('2026-11-18', '2026-11-20', 6),
      ...dailyLogs('2026-11-22', '2026-11-25', 6),
    ]);
    await openDay(store, '2026-11-21');
    expect(screen.getByTestId('day-2026-11-21').props.accessibilityLabel).toContain('missed');
    const before = counter(store);
    await fireEvent.changeText(screen.getByLabelText('Minutes', { exact: false }), '6');
    await fireEvent.press(screen.getByText('Add entry'));
    expect(logsOf(store)).toHaveLength(8);
    expect(counter(store)).toBe(before + 1);
    expect(screen.getByTestId('day-2026-11-21').props.accessibilityLabel).toContain('done');
  });

  it('shows a kind error for an invalid backfill amount', async () => {
    const store = storeWith({});
    await openDay(store, '2026-11-10');
    await fireEvent.press(screen.getByText('Add entry'));
    expect(screen.getByText('Enter an amount above zero.')).toBeTruthy();
    expect(logsOf(store)).toHaveLength(0);
  });

  it('toggles a check habit between Mark done and Undo done', async () => {
    const store = storeWith({ measure: 'check' });
    await openDay(store, '2026-11-26');
    await fireEvent.press(screen.getByText('Mark done'));
    expect(logsOf(store)).toHaveLength(1);
    await fireEvent.press(screen.getByText('Undo done'));
    expect(logsOf(store)).toHaveLength(0);
    await fireEvent.press(screen.getByTestId('day-2026-11-26'));
    expect(screen.getByText('Mark done')).toBeTruthy();
    await fireEvent.press(screen.getByText('Mark done'));
    expect(logsOf(store)).toHaveLength(1);
    expect(screen.getByText('Undo done')).toBeTruthy();
  });

  it('closes after undoing a daily yes/no day, leaving the snackbar in view', async () => {
    const store = storeWith({ measure: 'check' }, [makeLog('2026-11-10', 1)]);
    await openDay(store, '2026-11-10');
    await fireEvent.press(screen.getByText('Undo done'));
    expect(logsOf(store)).toHaveLength(0);
    expect(screen.queryByTestId('sheet')).toBeNull();
    expect(screen.getByText('Entry deleted')).toBeTruthy();
  });

  it('a second press of the same Undo done changes nothing more', async () => {
    const store = storeWith({ measure: 'check' }, [makeLog('2026-11-10', 1)]);
    await openDay(store, '2026-11-10');
    await doublePress('Undo done');
    expect(logsOf(store)).toEqual([]);
    expect(screen.queryByTestId('sheet')).toBeNull();
    expect(screen.getByText('Entry deleted')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(logsOf(store)).toHaveLength(1);
  });

  it.each([
    ['daily', 'day', '2026-11-10'],
    ['weekly, on a past week', 'week', '2026-11-18'],
  ] as const)('a double tap on Mark done logs once (%s)', async (_name, period, date) => {
    const store = storeWith({ measure: 'check', kind: 'fixed', period }, [], {
      finalGoal: null,
      startPercent: null,
      target: 1,
      endless: true,
    });
    await openDay(store, date);
    await doublePress('Mark done');
    expect(logsOf(store).map((l) => l.date)).toEqual([date]);
    expect(screen.getByTestId('sheet')).toBeTruthy();
    expect(screen.getByText('Undo done')).toBeTruthy();
    expect(screen.queryByTestId('snackbar')).toBeNull();
  });

  it('Mark done adds nothing when the week was marked on another day meanwhile', async () => {
    const store = storeWith({ measure: 'check', kind: 'fixed', period: 'week' }, [], {
      finalGoal: null,
      startPercent: null,
      target: 1,
      endless: true,
    });
    await openDay(store, '2026-11-18');
    const { onClick } = screen.getByRole('button', { name: 'Mark done' }).props;
    await act(async () => {
      store.getState().logEntry('read', 1, '2026-11-16');
      onClick({ stopPropagation: () => {} });
    });
    expect(logsOf(store).map((l) => l.date)).toEqual(['2026-11-16']);
  });

  it('shows a kind error when the store refuses the day', async () => {
    const store = storeWith({});
    await openDay(store, '2026-11-10');
    jest.spyOn(store.getState(), 'logEntry').mockImplementation(() => {
      throw new RangeError('nope');
    });
    await fireEvent.changeText(screen.getByLabelText('Minutes', { exact: false }), '6');
    await act(async () => fireEvent.press(screen.getByText('Add entry')));
    expect(screen.getByText('That day cannot be logged.')).toBeTruthy();
  });

  describe('weekly and monthly yes/no habits', () => {
    const yesNo = { measure: 'check', kind: 'fixed' } as const;
    const once = { finalGoal: 1, startPercent: 100, target: 1, endless: true } as const;
    const weekly = (logs: LogEntry[]) => storeWith({ ...yesNo, period: 'week' }, logs, once);

    it('the logged day shows the check mark', async () => {
      await openDay(weekly([makeLog('2026-11-24', 1)]), '2026-11-26');
      const logged = screen.getByTestId('day-2026-11-24');
      const hidden = { includeHiddenElements: true };
      expect(within(logged).getByTestId('icon-day-check', hidden)).toBeTruthy();
      expect(
        within(screen.getByTestId('day-2026-11-25')).queryByTestId('icon-day-check', hidden),
      ).toBeNull();
    });

    it('another day of a done week says when it was done', async () => {
      await openDay(weekly([makeLog('2026-11-24', 1)]), '2026-11-25');
      expect(screen.getByText('Done on Tuesday')).toBeTruthy();
      expect(screen.getByText('Undo done')).toBeTruthy();
      expect(screen.queryByText('Mark done')).toBeNull();
      expect(screen.queryByText('Nothing logged on this day yet.')).toBeNull();
    });

    it('undoing there removes the log of the other day', async () => {
      const store = weekly([makeLog('2026-11-24', 1)]);
      await openDay(store, '2026-11-25');
      await fireEvent.press(screen.getByText('Undo done'));
      expect(logsOf(store)).toHaveLength(0);
      expect(screen.getByText('Entry deleted')).toBeTruthy();
    });

    it('the logged day itself shows only Undo done', async () => {
      await openDay(weekly([makeLog('2026-11-24', 1)]), '2026-11-24');
      expect(screen.getByText('Undo done')).toBeTruthy();
      expect(screen.queryByText(/Done on/)).toBeNull();
    });

    it('a day of another week can be marked', async () => {
      const store = weekly([makeLog('2026-11-24', 1)]);
      await openDay(store, '2026-11-17');
      await fireEvent.press(screen.getByText('Mark done'));
      expect(
        logsOf(store)
          .map((l) => l.date)
          .sort(),
      ).toEqual(['2026-11-17', '2026-11-24']);
    });

    it('does not remove the logs of another week when undoing', async () => {
      const store = weekly([makeLog('2026-11-24', 1), makeLog('2026-11-17', 1)]);
      await openDay(store, '2026-11-25');
      await fireEvent.press(screen.getByText('Undo done'));
      expect(logsOf(store).map((l) => l.date)).toEqual(['2026-11-17']);
    });

    it('a monthly habit names the date', async () => {
      const store = storeWith({ ...yesNo, period: 'month' }, [makeLog('2026-11-03', 1)], once);
      await openDay(store, '2026-11-10');
      expect(screen.getByText('Done on November 3')).toBeTruthy();
    });

    it('closes after undoing from another day', async () => {
      const store = weekly([makeLog('2026-11-24', 1)]);
      await openDay(store, '2026-11-25');
      await fireEvent.press(screen.getByText('Undo done'));
      expect(logsOf(store)).toEqual([]);
      expect(screen.queryByTestId('sheet')).toBeNull();
      expect(screen.getByText('Entry deleted')).toBeTruthy();
    });

    it('a double tap on another day does not move the mark', async () => {
      const store = weekly([makeLog('2026-11-24', 1)]);
      const before = logsOf(store);
      await openDay(store, '2026-11-25');
      await doublePress('Undo done');
      expect(logsOf(store)).toEqual([]);
      expect(screen.getByText('Entry deleted')).toBeTruthy();
      await fireEvent.press(screen.getByText('Undo'));
      expect(logsOf(store)).toEqual(before);
    });

    it('a monthly undo from another day removes that log and Undo brings it back', async () => {
      const store = storeWith({ ...yesNo, period: 'month' }, [makeLog('2026-11-03', 1)], once);
      const before = logsOf(store);
      await openDay(store, '2026-11-10');
      await fireEvent.press(screen.getByText('Undo done'));
      expect(logsOf(store)).toEqual([]);
      expect(screen.queryByTestId('sheet')).toBeNull();
      await fireEvent.press(screen.getByText('Undo'));
      expect(logsOf(store)).toEqual(before);
    });

    it.each(['week', 'month'] as const)(
      'a screen reader hears a marked %s day as done',
      async (period) => {
        const store = storeWith({ ...yesNo, period }, [makeLog('2026-11-24', 1)], once);
        await renderWithProviders(<DetailScreen habitId="read" />, { store });
        const day = (date: string) => screen.getByTestId(`day-${date}`);
        expect(day('2026-11-24').props.accessibilityLabel).toBe('November 24, done');
        expect(day('2026-11-25').props.accessibilityLabel).toBe('November 25');
      },
    );
  });

  it('a screen reader hears entries on the days of other habits', async () => {
    const logs = [makeLog('2026-11-24', 1)];
    const label = () => screen.getByTestId('day-2026-11-24').props.accessibilityLabel;
    const daily = storeWith({ measure: 'check', kind: 'fixed' }, logs, { target: 1 });
    const first = await renderWithProviders(<DetailScreen habitId="read" />, { store: daily });
    expect(label()).toBe('November 24, done, has entries');
    await first.unmount();
    const weeklyCount = { measure: 'count', kind: 'fixed', period: 'week' } as const;
    const count = storeWith(weeklyCount, logs, { target: 1 });
    await renderWithProviders(<DetailScreen habitId="read" />, { store: count });
    expect(label()).toBe('November 24, has entries');
  });

  it('names an entry of one in the singular', async () => {
    const unit = { measure: 'count', unit: 'glasses', unitOne: 'glass' } as const;
    await openDay(storeWith(unit, [makeLog('2026-11-10', 1)]), '2026-11-10');
    expect(screen.getByLabelText('Delete entry 1 glass')).toBeTruthy();
    expect(screen.getByLabelText('Edit entry 1 glass')).toBeTruthy();
  });
});
