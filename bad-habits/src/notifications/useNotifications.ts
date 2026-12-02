import { useEffect, useRef } from 'react';
import { AppState as RNAppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router, usePathname, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { StoreApi } from 'zustand';
import type { Repository } from '@/data/repository';
import { todayISO } from '@/lib/clock';
import type { AppState } from '@/state/store';
import { NOTIFICATION_TASK } from './actions';
import { registerCategories } from './categories';
import { askOnFirstLaunch } from './firstLaunch';
import { HANDLED_KEY, handleResponse, type ResponseLike } from './responses';
import { repairNotifications, syncNotifications } from './scheduler';
import { startNotificationSync } from './sync';

const warn = (what: string) => (e: unknown) => console.warn(what, e);

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Wires notifications to a loaded store: registers the log actions and the background task,
 * keeps the schedule in step with the store, and handles taps while the app runs (a log button
 * writes and reloads the store; a tap on a notification with a `url` opens that screen).
 * The first launch's permission request waits while `askPermission` is false (onboarding shows).
 */
export function useNotifications(
  store: StoreApi<AppState>,
  repo: Repository,
  askPermission = true,
): void {
  const { t } = useTranslation();

  useEffect(() => {
    if (!askPermission) return;
    void askOnFirstLaunch(store, repo).catch(warn('Could not ask for notification permission.'));
  }, [askPermission, store, repo]);
  const pathname = usePathname();
  const currentPath = useRef(pathname);
  useEffect(() => {
    currentPath.current = pathname;
  }, [pathname]);

  useEffect(() => {
    void registerCategories(t).catch(warn('Could not register notification actions.'));
    if (Platform.OS === 'android') {
      void Notifications.registerTaskAsync(NOTIFICATION_TASK).catch(
        warn('Could not register the notification task.'),
      );
    }
    const stop = startNotificationSync(store, {
      sync: syncNotifications,
      repair: repairNotifications,
      t,
    });

    const handledNow = () => JSON.stringify(repo.getSetting(HANDLED_KEY) ?? null);
    let seen = handledNow();
    const onResponse = (r: ResponseLike): void => {
      const outcome = handleResponse(r, repo, todayISO(new Date()));
      seen = handledNow();
      if (outcome.kind === 'logged') store.getState().init();
      // Deferred so a cold start has mounted the navigator first. Already on that screen:
      // replace it rather than stacking a second copy.
      else if (outcome.kind === 'open' && outcome.url) {
        const url = outcome.url;
        setTimeout(() => {
          if (currentPath.current === url.split('?')[0]) router.replace(url as Href);
          else router.push(url as Href);
        }, 0);
      }
    };
    const launch = Notifications.getLastNotificationResponse();
    if (launch) onResponse(launch);
    const sub = Notifications.addNotificationResponseReceivedListener(onResponse);

    // The background task may have logged while the app sat in the background: reload then.
    const appState = RNAppState.addEventListener('change', (status) => {
      if (status !== 'active') return;
      const now = handledNow();
      if (now === seen) return;
      seen = now;
      store.getState().init();
    });
    return () => {
      stop();
      sub.remove();
      appState.remove();
    };
  }, [store, repo, t]);
}
