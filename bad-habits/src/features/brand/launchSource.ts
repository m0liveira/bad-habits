import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';
import { isShareLink } from '@/features/recap/autoOpen';

/** What started the app: the launcher (`plain`), a notification tap, or a link into the app. */
export type LaunchSource = 'plain' | 'notification' | 'link';

/** `badhabits://` with somewhere to go (a bare `badhabits://` opens Today like the launcher). */
const APP_LINK = /^badhabits:\/{2,3}[^/?#]/i;
/** The development client starts the app with a link of its own, which is not the person's. */
const DEV_LAUNCHER = /^[^:]+:\/{2,3}expo-development-client(?:[/?#]|$)/i;

/** Whether a start link takes the person somewhere: a shared habit or any other app link. */
export function isLaunchLink(url: string): boolean {
  return isShareLink(url) || (APP_LINK.test(url) && !DEV_LAUNCHER.test(url));
}

/**
 * How the app was opened, for things that only play on a plain launch (the splash, onboarding):
 * the same checks as `useRecapAutoOpen` and `useNotifications`. Call it at launch; a link that
 * cannot be read counts as plain.
 */
export async function launchSource(): Promise<LaunchSource> {
  if (Notifications.getLastNotificationResponse()) return 'notification';
  try {
    const url = await Linking.getInitialURL();
    return url && isLaunchLink(url) ? 'link' : 'plain';
  } catch {
    return 'plain';
  }
}

let atStart: Promise<LaunchSource> | null = null;

/**
 * `launchSource()` asked once per run, at its first call, and that answer given to every caller
 * (the splash, the onboarding check): asked again later, a notification tapped while the app was
 * open would pass for how it was launched.
 */
export function launchSourceAtStart(): Promise<LaunchSource> {
  atStart ??= launchSource();
  return atStart;
}

/** Tests only: the next call asks again, as on a new run of the app. */
export function forgetLaunchSource(): void {
  atStart = null;
}
