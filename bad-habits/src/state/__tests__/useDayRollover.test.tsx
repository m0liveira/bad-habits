import { act, render } from '@testing-library/react-native';
import { AppState as RNAppState } from 'react-native';
import { createFakeRepository } from '../../../test/fakeRepository';
import { msUntilNextMidnight, systemClock } from '@/lib/clock';
import { createAppStore, StoreProvider } from '../store';
import { useDayRollover } from '../useDayRollover';

function Probe(): null {
  useDayRollover();
  return null;
}

describe('useDayRollover', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-11-26T20:00:00'));
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  async function mount() {
    const store = createAppStore(createFakeRepository(), systemClock);
    const refreshToday = jest.fn();
    store.setState({ refreshToday });
    const view = await render(
      <StoreProvider store={store}>
        <Probe />
      </StoreProvider>,
    );
    return { refreshToday, view };
  }

  it('refreshes at midnight and reschedules', async () => {
    const { refreshToday } = await mount();
    await act(async () => {
      jest.advanceTimersByTime(msUntilNextMidnight(new Date()));
    });
    expect(refreshToday).toHaveBeenCalledTimes(1);
    await act(async () => {
      jest.advanceTimersByTime(24 * 60 * 60 * 1000);
    });
    expect(refreshToday).toHaveBeenCalledTimes(2);
  });

  it('refreshes when the app becomes active', async () => {
    let listener: ((s: string) => void) | undefined;
    jest.spyOn(RNAppState, 'addEventListener').mockImplementation((_type, fn) => {
      listener = fn as (s: string) => void;
      return { remove: jest.fn() };
    });
    const { refreshToday } = await mount();
    await act(async () => listener?.('background'));
    expect(refreshToday).not.toHaveBeenCalled();
    await act(async () => listener?.('active'));
    expect(refreshToday).toHaveBeenCalledTimes(1);
  });

  it('stops the timer on unmount', async () => {
    const { refreshToday, view } = await mount();
    await view.unmount();
    await act(async () => {
      jest.advanceTimersByTime(48 * 60 * 60 * 1000);
    });
    expect(refreshToday).not.toHaveBeenCalled();
  });
});
