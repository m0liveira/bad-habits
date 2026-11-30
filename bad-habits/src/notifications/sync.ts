import { AppState as RNAppState } from 'react-native';
import type { TFunction } from 'i18next';
import type { HabitState } from '@/domain/engine';
import type { StoreApi } from 'zustand';
import { selectHabitState } from '@/state/selectors';
import type { AppState } from '@/state/store';
import { planNotifications, type PlannedNotification } from './plan';

export const SYNC_DEBOUNCE_MS = 500;

/** The notification plan for the store's current state. */
export function planFromState(s: AppState, now: Date, t: TFunction): PlannedNotification[] {
  const bundles = Object.values(s.bundles);
  const states: Record<string, HabitState> = {};
  for (const b of bundles) {
    if (b.habit.status === 'active') states[b.habit.id] = selectHabitState(s, b.habit.id);
  }
  return planNotifications({ bundles, states, settings: s.settings, today: s.today, now, t });
}

/**
 * Keeps scheduled notifications in step with the store: after any change (and once at start)
 * it waits `delayMs` for things to settle, re-plans, and calls `sync` only when the plan
 * differs from the last one that was applied. Leaving the app skips the wait (Android stops timers
 * while it is paused). Coming back applies the plan again even when it is unchanged, so whatever the
 * phone still holds is replaced. Syncs run one at a time. Returns a stop function.
 */
export function startNotificationSync(
  store: StoreApi<AppState>,
  opts: {
    sync(plan: PlannedNotification[]): Promise<void>;
    t: TFunction;
    now?: () => Date;
    delayMs?: number;
  },
): () => void {
  const now = opts.now ?? (() => new Date());
  const delayMs = opts.delayMs ?? SYNC_DEBOUNCE_MS;
  let applied: string | null = null;
  let reapply = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queue: Promise<void> = Promise.resolve();

  // Never rejects, so one failure cannot stall the queue for the rest of the session.
  const run = async (): Promise<void> => {
    try {
      const plan = planFromState(store.getState(), now(), opts.t);
      const signature = JSON.stringify(plan);
      if (signature === applied && !reapply) return;
      reapply = false;
      await opts.sync(plan);
      applied = signature;
    } catch (e) {
      applied = null; // retry on the next change
      console.warn('Could not schedule notifications.', e);
    }
  };

  const runNow = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    queue = queue.then(run, run);
  };
  const schedule = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(runNow, delayMs);
  };

  schedule();
  const unsubscribe = store.subscribe(schedule);
  const appState = RNAppState.addEventListener('change', (status) => {
    if (status === 'active') {
      reapply = true;
      schedule();
    } else if (timer !== undefined) runNow();
  });
  return () => {
    if (timer !== undefined) clearTimeout(timer);
    unsubscribe();
    appState.remove();
  };
}
