import { AppState as RNAppState } from 'react-native';
import type { TFunction } from 'i18next';
import type { HabitState } from '@/domain/engine';
import type { StoreApi } from 'zustand';
import { selectHabitState } from '@/state/selectors';
import type { AppState } from '@/state/store';
import { dueEveningId, planNotifications, type PlannedNotification } from './plan';

export const SYNC_DEBOUNCE_MS = 500;

function planInputs(s: AppState, now: Date) {
  const bundles = Object.values(s.bundles);
  const states: Record<string, HabitState> = {};
  for (const b of bundles) {
    if (b.habit.status === 'active') states[b.habit.id] = selectHabitState(s, b.habit.id);
  }
  return { bundles, states, settings: s.settings, today: s.today, now };
}

/** The notification plan for the store's current state. */
export function planFromState(s: AppState, now: Date, t: TFunction): PlannedNotification[] {
  return planNotifications({ ...planInputs(s, now), t });
}

/**
 * Keeps scheduled notifications in step with the store: after any change (and once at start)
 * it waits `delayMs` for things to settle, re-plans, and acts only when the plan differs from the
 * last one that was applied. Leaving the app skips the wait, and so does a change in the background
 * (Android stops timers while it is paused). Runs are one at a time. Returns a stop function.
 *
 * `sync` replaces everything: on the first run (a force-stop drops Android's alarms but keeps its
 * list) and when the person changed the plan. `repair` fixes only what differs, so a due reminder
 * that Android has not delivered yet still arrives: on coming back to the app, and when just the
 * passing of time changed the plan (the evening check's time passed, a new day began).
 */
export function startNotificationSync(
  store: StoreApi<AppState>,
  opts: {
    sync(plan: PlannedNotification[]): Promise<void>;
    repair(plan: PlannedNotification[], dueEvening: string | null, now: Date): Promise<void>;
    t: TFunction;
    now?: () => Date;
    delayMs?: number;
  },
): () => void {
  const now = opts.now ?? (() => new Date());
  const delayMs = opts.delayMs ?? SYNC_DEBOUNCE_MS;
  let applied: { state: AppState; signature: string } | null = null;
  let returned = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queue: Promise<void> = Promise.resolve();

  const planAt = (s: AppState, at: Date) => {
    const inputs = planInputs(s, at);
    const plan = planNotifications({ ...inputs, t: opts.t });
    const dueEvening = dueEveningId(inputs);
    return { plan, dueEvening, signature: JSON.stringify([plan, dueEvening]) };
  };

  // Never rejects, so one failure cannot stall the queue for the rest of the session.
  const run = async (): Promise<void> => {
    try {
      const state = store.getState();
      const at = now();
      const { plan, dueEvening, signature } = planAt(state, at);
      if (signature === applied?.signature && !returned) return;
      returned = false;
      // The state applied last, planned for this moment: the same result means only time passed.
      const unchanged =
        applied !== null &&
        planAt({ ...applied.state, today: state.today }, at).signature === signature;
      if (unchanged) await opts.repair(plan, dueEvening, at);
      else await opts.sync(plan);
      applied = { state, signature };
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
  const unsubscribe = store.subscribe(() => {
    if (RNAppState.currentState === 'background') runNow();
    else schedule();
  });
  const appState = RNAppState.addEventListener('change', (status) => {
    if (status === 'active') {
      returned = true;
      schedule();
    } else if (timer !== undefined) runNow();
  });
  return () => {
    if (timer !== undefined) clearTimeout(timer);
    unsubscribe();
    appState.remove();
  };
}
