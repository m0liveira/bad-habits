import { useEffect, useRef } from 'react';
import { Linking } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router, usePathname, type Href } from 'expo-router';
import { useStore, type StoreApi } from 'zustand';
import type { Repository } from '@/data/repository';
import { buildRecap } from '@/domain/recap';
import { autoShownKey } from '@/state/recapShown';
import type { AppState } from '@/state/store';
import { autoOpenYear, isShareLink, TAB_PATHS } from './autoOpen';
import { recapInputs } from './useRecap';

/**
 * The year whose review should open by itself, or null. The recap is built last, so the check is
 * cheap outside the season and once the review was shown.
 */
function dueYear(store: StoreApi<AppState>, repo: Repository): number | null {
  const { bundles, today } = store.getState();
  const year = autoOpenYear(today);
  if (year === null || repo.getSetting<boolean>(autoShownKey(year))) return null;
  return buildRecap(recapInputs(bundles, today), year, today) === null ? null : year;
}

/** Opens the review of `year`, once ever. */
function openReview(repo: Repository, year: number): void {
  const key = autoShownKey(year);
  if (repo.getSetting<boolean>(key)) return;
  // Marked before opening, so closing early, a crash or a second check never reopens it.
  repo.setSetting(key, true);
  router.push(`/recap/${year}` as Href);
}

/**
 * Mount once the store has loaded. At the turn of the year, opens the closing year's review
 * once, unless the year has none or the app was opened by a share link or a notification tap
 * (what the person tapped wins; the review then waits for a later check). Checks at launch, when
 * `today` changes (a foreground or midnight while the app stays alive) and when the person comes
 * back to a tab or switches tabs; a later check opens only over a tab screen, so it never covers
 * what the person is doing. A review the person opened by hand counts too (see `RecapStory`).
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
    if (atLaunch && Notifications.getLastNotificationResponse()) return;
    const year = dueYear(store, repo);
    if (year === null) return;

    // Deferred like a notification tap, so a cold start has mounted the navigator first.
    const open = () => {
      timer = setTimeout(() => {
        if (atLaunch || TAB_PATHS.includes(currentPath.current)) openReview(repo, year);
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

  // The path at launch is not a return. Deferred, and cancelled when the path changes again, so a
  // tab that is only passed through (a launch link settling, a redirect) is not one either.
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (pathname === lastPath.current) return;
    lastPath.current = pathname;
    if (!TAB_PATHS.includes(pathname)) return;
    const year = dueYear(store, repo);
    if (year === null) return;
    const timer = setTimeout(() => openReview(repo, year), 0);
    return () => clearTimeout(timer);
  }, [store, repo, pathname]);
}
