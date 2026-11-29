import { useEffect } from 'react';
import { AppState as RNAppState } from 'react-native';
import { msUntilNextMidnight } from '@/lib/clock';
import { useStoreApi } from './store';

/** Refreshes `today` when the app returns to the foreground and at every local midnight. */
export function useDayRollover(): void {
  const store = useStoreApi();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = (): void => store.getState().refreshToday();
    const schedule = (): void => {
      timer = setTimeout(() => {
        refresh();
        schedule();
      }, msUntilNextMidnight(new Date()));
    };
    schedule();
    const sub = RNAppState.addEventListener('change', (status) => {
      if (status !== 'active') return;
      refresh();
      if (timer !== undefined) clearTimeout(timer);
      schedule();
    });
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      sub.remove();
    };
  }, [store]);
}
