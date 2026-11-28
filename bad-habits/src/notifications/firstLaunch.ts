import type { StoreApi } from 'zustand';
import type { Repository } from '@/data/repository';
import type { AppState } from '@/state/store';
import { ensureNotificationPermission } from './permissions';

/** Set once the app has asked for notification permission on a first launch. */
export const ASKED_KEY = 'notifications.askedOnFirstLaunch';

/**
 * On the first launch, asks for notification permission once, and turns the evening check on or
 * off to match the answer. Later launches never ask; the Settings switch and reminders still can.
 */
export async function askOnFirstLaunch(
  store: StoreApi<AppState>,
  repo: Repository,
  ask: () => Promise<boolean> = ensureNotificationPermission,
): Promise<void> {
  if (repo.getSetting<boolean>(ASKED_KEY)) return;
  // Marked before asking, so a second mount or a crash mid-prompt never asks twice.
  repo.setSetting(ASKED_KEY, true);
  const allowed = await ask();
  const evening = store.getState().settings.eveningCheck;
  if (evening.enabled !== allowed) {
    store.getState().setSetting('eveningCheck', { ...evening, enabled: allowed });
  }
}
