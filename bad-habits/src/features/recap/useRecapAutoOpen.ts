import { useEffect } from 'react';
import { Linking } from 'react-native';
import { router, type Href } from 'expo-router';
import type { StoreApi } from 'zustand';
import type { Repository } from '@/data/repository';
import { buildRecap } from '@/domain/recap';
import type { AppState } from '@/state/store';
import { autoOpenYear, autoShownKey } from './autoOpen';
import { recapInputs } from './useRecap';

/**
 * Mount once the store has loaded. At the turn of the year, opens the closing year's review
 * once, unless the year has none or the app was opened by a link (a shared habit wins).
 */
export function useRecapAutoOpen(store: StoreApi<AppState>, repo: Repository): void {
  useEffect(() => {
    let alive = true;
    const { bundles, today } = store.getState();
    const year = autoOpenYear(today);
    if (year === null) return;
    const key = autoShownKey(year);
    if (repo.getSetting<boolean>(key)) return;
    if (buildRecap(recapInputs(bundles, today), year, today) === null) return;
    void Linking.getInitialURL()
      .then((url) => {
        if (!alive || url !== null || repo.getSetting<boolean>(key)) return;
        // Marked before opening, so closing early, a crash or a second mount never reopens it.
        repo.setSetting(key, true);
        router.push(`/recap/${year}` as Href);
      })
      .catch((e: unknown) => console.warn('Could not check the launch link.', e));
    return () => {
      alive = false;
    };
  }, [store, repo]);
}
