import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { t } from 'i18next';
import { db } from '@/data/client';
import { createRepository, type Repository } from '@/data/repository';
import { initI18n } from '@/i18n';
import { systemClock, todayISO } from '@/lib/clock';
import { createAppStore } from '@/state/store';
import { NOTIFICATION_TASK } from './actions';
import { handleResponse, isLogAction, type ResponseLike } from './responses';
import { syncNotifications } from './scheduler';
import { planFromState } from './sync';

/** Re-plans from the database after a background log, so tonight's evening check stays true. */
async function resyncFromDatabase(repo: Repository): Promise<void> {
  initI18n();
  const store = createAppStore(repo, systemClock);
  store.getState().init();
  await syncNotifications(planFromState(store.getState(), new Date(), t));
}

// Defined at module scope and imported by index.ts, the app entry, ahead of expo-router: on
// Android a log button tapped while the app is backgrounded or killed starts the bundle
// headless (no route is loaded) and runs this task without opening the app.
TaskManager.defineTask<Notifications.NotificationTaskPayload>(
  NOTIFICATION_TASK,
  async ({ data, error }) => {
    if (error || !data || !('actionIdentifier' in data)) return;
    // Plain taps open the app; the foreground listener routes those.
    if (!isLogAction(data.actionIdentifier)) return;
    try {
      const repo = createRepository(db);
      const outcome = handleResponse(data as ResponseLike, repo, todayISO(new Date()));
      if (outcome.kind === 'logged') await resyncFromDatabase(repo);
    } catch (e) {
      console.warn('Could not log from the notification.', e);
    }
  },
);
