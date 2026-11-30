import { useEffect } from 'react';
import { Linking } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import type { StoreApi } from 'zustand';
import type { Repository } from '@/data/repository';
import { buildRecap } from '@/domain/recap';
import type { AppState } from '@/state/store';
import { autoOpenYear, autoShownKey, isShareLink } from './autoOpen';
import { recapInputs } from './useRecap';

/**
 * Mount once the store has loaded. At the turn of the year, opens the closing year's review
 * once, unless the year has none or the app was opened by a share link or a notification tap
 * (what the person tapped wins; the review then waits for a later launch).
 */
export function useRecapAutoOpen(store: StoreApi<AppState>, repo: Repository): void {
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const { bundles, today } = store.getState();
    const year = autoOpenYear(today);
    if (year === null) return;
    const key = autoShownKey(year);
    if (repo.getSetting<boolean>(key)) return;
    if (Notifications.getLastNotificationResponse()) return;
    if (buildRecap(recapInputs(bundles, today), year, today) === null) return;
    void Linking.getInitialURL()
      .then((url) => {
        if (!alive || (url && isShareLink(url))) return;
        // Deferred like a notification tap, so a cold start has mounted the navigator first.
        timer = setTimeout(() => {
          if (!alive || repo.getSetting<boolean>(key)) return;
          // Marked before opening, so closing early, a crash or a second mount never reopens it.
          repo.setSetting(key, true);
          router.push(`/recap/${year}` as Href);
        }, 0);
      })
      .catch((e: unknown) => console.warn('Could not check the launch link.', e));
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [store, repo]);
}
