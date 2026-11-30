import { useEffect, useRef } from 'react';
import { Linking } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router, usePathname, type Href } from 'expo-router';
import { useStore, type StoreApi } from 'zustand';
import type { Repository } from '@/data/repository';
import { buildRecap } from '@/domain/recap';
import type { AppState } from '@/state/store';
import { autoOpenYear, autoShownKey, isShareLink } from './autoOpen';
import { recapInputs } from './useRecap';

/** Home, Completed and Settings: the only screens a later check may open the review over. */
const TAB_PATHS: readonly string[] = ['/', '/completed', '/settings'];

/**
 * Mount once the store has loaded. At the turn of the year, opens the closing year's review
 * once, unless the year has none or the app was opened by a share link or a notification tap
 * (what the person tapped wins; the review then waits for a later check). Checks at launch and
 * again whenever `today` changes (a foreground or midnight while the app stays alive); a later
 * check opens only over a tab screen, so it never covers what the person is doing.
 */
export function useRecapAutoOpen(store: StoreApi<AppState>, repo: Repository): void {
  const today = useStore(store, (s) => s.today);
  const pathname = usePathname();
  const currentPath = useRef(pathname);
  useEffect(() => {
    currentPath.current = pathname;
  }, [pathname]);
  const launched = useRef(false);

  useEffect(() => {
    const atLaunch = !launched.current;
    launched.current = true;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const year = autoOpenYear(today);
    if (year === null) return;
    const key = autoShownKey(year);
    if (repo.getSetting<boolean>(key)) return;
    if (atLaunch && Notifications.getLastNotificationResponse()) return;
    if (buildRecap(recapInputs(store.getState().bundles, today), year, today) === null) return;

    // Deferred like a notification tap, so a cold start has mounted the navigator first.
    const open = () => {
      timer = setTimeout(() => {
        if (!alive || repo.getSetting<boolean>(key)) return;
        if (!atLaunch && !TAB_PATHS.includes(currentPath.current)) return;
        // Marked before opening, so closing early, a crash or a second mount never reopens it.
        repo.setSetting(key, true);
        router.push(`/recap/${year}` as Href);
      }, 0);
    };
    if (atLaunch) {
      void Linking.getInitialURL()
        .then((url) => {
          if (alive && !(url && isShareLink(url))) open();
        })
        .catch((e: unknown) => console.warn('Could not check the launch link.', e));
    } else {
      open();
    }
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [store, repo, today]);
}
