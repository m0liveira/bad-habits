import { useMemo } from 'react';
import { buildRecap, type Recap, type RecapHabitInput } from '@/domain/recap';
import type { ISODate } from '@/domain/types';
import { selectHabitState } from '@/state/selectors';
import { useAppStore, type AppState } from '@/state/store';

/** Every habit with its history and its `evaluate()` state for `today`. */
export function recapInputs(bundles: AppState['bundles'], today: ISODate): RecapHabitInput[] {
  return Object.values(bundles).map((b) => ({
    habit: b.habit,
    revisions: b.revisions,
    logs: b.logs,
    decisions: b.decisions,
    state: selectHabitState({ bundles, today }, b.habit.id),
  }));
}

/**
 * The recap of `year`, or null when it has none; recomputed only when the bundles or today change.
 * `preview` (dev only) shows the year so far, whatever the date and the number of days.
 */
export function useRecap(year: number, preview = false): Recap | null {
  const bundles = useAppStore((s) => s.bundles);
  const today = useAppStore((s) => s.today);
  return useMemo(
    () =>
      Number.isInteger(year)
        ? buildRecap(recapInputs(bundles, today), year, today, { preview })
        : null,
    [bundles, today, year, preview],
  );
}
