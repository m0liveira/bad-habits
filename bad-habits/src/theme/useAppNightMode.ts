import { useEffect, useSyncExternalStore } from 'react';
import { useOptionalStoreApi } from '@/state/store';
import { setAppNightMode } from '../../modules/app-night-mode';

const noopSubscribe = (): (() => void) => () => {};

/**
 * Keeps Android told the app's Theme (Settings → Theme), so the next cold start's native splash
 * is drawn in it (spec §11). Calls once the store has loaded, never with the default before it,
 * which would flip the running app's night mode for a moment, and again whenever the setting
 * changes: in Settings, through a restore or through Delete all.
 */
export function useAppNightMode(): void {
  const store = useOptionalStoreApi();
  const theme = useSyncExternalStore(store ? store.subscribe : noopSubscribe, () => {
    const state = store?.getState();
    return state?.ready ? state.settings.theme : null;
  });
  useEffect(() => {
    if (theme === null) return;
    try {
      setAppNightMode(theme);
    } catch (e) {
      console.warn('Could not pass the theme to Android; the splash keeps following the phone.', e);
    }
  }, [theme]);
}
