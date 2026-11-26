import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { TFunction } from 'i18next';
import { ACTION_FOR, type CategoryId } from './plan';

export type { CategoryId } from './plan';

/**
 * Whether tapping a log action on Android brings the app to the front. With `false` the log is
 * written in the background (the notification task) without opening the app. Flip to `true` if
 * the background path proves unreliable on a device; the foreground listener then handles it.
 */
export const ANDROID_ACTIONS_OPEN_APP = false;

/** iOS actions always open the app, so a tap on a killed app is never lost. */
const opensAppToForeground = Platform.OS === 'ios' || ANDROID_ACTIONS_OPEN_APP;

/** Registers the log-action categories that reminders reference by `categoryIdentifier`. */
export async function registerCategories(t: TFunction): Promise<void> {
  const titles = { done: t('notifications.done'), 'plus-one': t('notifications.plusOne') };
  const ids: CategoryId[] = ['log-check', 'log-minutes', 'log-count'];
  await Promise.all(
    ids.map((id) => {
      const action = ACTION_FOR[id];
      return Notifications.setNotificationCategoryAsync(id, [
        { identifier: action, buttonTitle: titles[action], options: { opensAppToForeground } },
      ]);
    }),
  );
}
