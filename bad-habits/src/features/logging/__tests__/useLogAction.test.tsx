import { act, fireEvent, renderHook, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Pressable, Text } from 'react-native';
import i18next from 'i18next';
import { MAX_LOG_VALUE } from '@/domain/constants';
import type { Habit } from '@/domain/types';
import { initI18n } from '@/i18n';
import type { Clock } from '@/lib/clock';
import { createAppStore, StoreProvider } from '@/state/store';
import { makeHabit, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { useLogAction, type LogHost } from '../useLogAction';

const clock: Clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };
const CANNOT_LOG = 'That day cannot be logged.';
const SLIP = 'Logged. A slip is just information, not a failure. More energy';

function setup(habit: Partial<Habit> = {}) {
  initI18n();
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'pushups', measure: 'count', createdOn: '2026-11-26', ...habit }),
    makeRevision(
      habit.kind === 'cut_down'
        ? { habitId: 'pushups', finalGoal: null, startPercent: null, baseline: 5, limit: 0 }
        : { habitId: 'pushups' },
    ),
    null,
  );
  const addLog = jest.spyOn(repo, 'addLog');
  const store = createAppStore(repo, clock);
  store.getState().init();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <StoreProvider store={store}>
      <I18nextProvider i18n={i18next}>{children}</I18nextProvider>
    </StoreProvider>
  );
  return { repo, addLog, store, wrapper };
}

function makeHost() {
  return { onNotice: jest.fn(), openAmount: jest.fn(), onDeleted: jest.fn() } satisfies LogHost;
}

describe('useLogAction.logCount', () => {
  it('logs nothing, and does not throw, for a habit that was deleted', async () => {
    const { addLog, store, wrapper } = setup();
    const { result } = await renderHook(() => useLogAction('pushups'), { wrapper });
    await act(async () => store.getState().deleteHabit('pushups'));
    expect(store.getState().bundles.pushups).toBeUndefined();

    await act(async () => {
      expect(() => result.current.logCount(3)).not.toThrow();
    });
    expect(addLog).not.toHaveBeenCalled();
    expect(store.getState().bundles.pushups).toBeUndefined();
  });
});

describe("useLogAction with a log that isn't allowed", () => {
  /** The clock moved back after the habit was made. */
  const TOMORROW = '2026-11-27';

  it.each(['quickLog', 'logCount'] as const)(
    "a log that isn't allowed shows a kind message (%s)",
    async (action) => {
      const { addLog, store, wrapper } = setup({ createdOn: TOMORROW });
      const host = makeHost();
      const { result } = await renderHook(() => useLogAction('pushups', host), { wrapper });
      await act(async () => result.current[action](3));
      expect(host.onNotice.mock.calls).toEqual([[CANNOT_LOG]]);
      expect(addLog).not.toHaveBeenCalled();
      expect(store.getState().bundles.pushups.logs).toEqual([]);
    },
  );

  it('a cut-down habit gets the message without the slip note', async () => {
    const { addLog, wrapper } = setup({
      createdOn: TOMORROW,
      kind: 'cut_down',
      why: 'More energy',
    });
    const host = makeHost();
    const { result } = await renderHook(() => useLogAction('pushups', host), { wrapper });
    await act(async () => result.current.quickLog());
    expect(host.onNotice.mock.calls).toEqual([[CANNOT_LOG]]);
    expect(addLog).not.toHaveBeenCalled();
  });

  it('an amount over the cap still throws, without the day message', async () => {
    const { addLog, wrapper } = setup();
    const host = makeHost();
    const { result } = await renderHook(() => useLogAction('pushups', host), { wrapper });
    await act(async () => {
      expect(() => result.current.logCount(MAX_LOG_VALUE.count + 1)).toThrow(RangeError);
    });
    expect(host.onNotice).not.toHaveBeenCalled();
    expect(addLog).not.toHaveBeenCalled();
  });

  it.each([new Error('disk full'), new RangeError('bad column index')])(
    'any other error still throws (%s)',
    async (error) => {
      const { addLog, wrapper } = setup();
      addLog.mockImplementation(() => {
        throw error;
      });
      const host = makeHost();
      const { result } = await renderHook(() => useLogAction('pushups', host), { wrapper });
      await act(async () => {
        expect(() => result.current.quickLog()).toThrow(error);
      });
      expect(host.onNotice).not.toHaveBeenCalled();
    },
  );
});

describe('useLogAction without a host', () => {
  function Screen(p: { onNotice?(message: string): void }) {
    const { quickLog, sheet } = useLogAction('pushups', undefined, { onNotice: p.onNotice });
    return (
      <>
        <Pressable onPress={quickLog}>
          <Text>Log</Text>
        </Pressable>
        {sheet}
      </>
    );
  }
  const cutDown = { kind: 'cut_down', why: 'More energy' } as const;

  it('keeps its own snackbar when the screen passes no onNotice', async () => {
    const { store } = setup(cutDown);
    await renderWithProviders(<Screen />, { store });
    await fireEvent.press(screen.getByText('Log'));
    expect(screen.getByText(SLIP)).toBeTruthy();
    expect(screen.getAllByTestId('snackbar')).toHaveLength(1);
  });

  it('hands the message to the screen that passes onNotice and shows none itself', async () => {
    const { store } = setup(cutDown);
    const onNotice = jest.fn();
    await renderWithProviders(<Screen onNotice={onNotice} />, { store });
    await fireEvent.press(screen.getByText('Log'));
    expect(onNotice.mock.calls).toEqual([[SLIP]]);
    expect(screen.queryByTestId('snackbar')).toBeNull();
  });
});
