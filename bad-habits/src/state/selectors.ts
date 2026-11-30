import { evaluate, type HabitState } from '@/domain/engine';
import type { HabitStatus, ISODate } from '@/domain/types';
import type { HabitBundle } from '@/data/repository';
import type { AppState } from './store';

const stateCache = new WeakMap<HabitBundle, { today: ISODate; state: HabitState }>();

/** Memoized per (bundle reference, today); writes replace the bundle, which invalidates it. */
export function selectHabitState(
  s: Pick<AppState, 'bundles' | 'today'>,
  habitId: string,
): HabitState {
  const bundle = s.bundles[habitId];
  if (!bundle) throw new Error(`Unknown habit: ${habitId}`);
  const cached = stateCache.get(bundle);
  if (cached && cached.today === s.today) return cached.state;
  const state = evaluate({
    habit: bundle.habit,
    revisions: bundle.revisions,
    logs: bundle.logs,
    decisions: bundle.decisions,
    today: s.today,
  });
  stateCache.set(bundle, { today: s.today, state });
  return state;
}

export interface HomeSections {
  day: string[];
  week: string[];
  month: string[];
}

type Bundles = AppState['bundles'];

// The list selectors are memoized on the `bundles` reference so that
// `useAppStore(selectHomeSections)` returns a stable value between writes.
const homeCache = new WeakMap<Bundles, HomeSections>();
const completedCache = new WeakMap<Bundles, string[]>();
const archivedCache = new WeakMap<Bundles, string[]>();

function bundlesWithStatus(bundles: Bundles, status: HabitStatus): HabitBundle[] {
  return Object.values(bundles)
    .filter((b) => b.habit.status === status)
    .sort((a, b) => a.habit.sortOrder - b.habit.sortOrder);
}

/** Active habit ids per period, by sortOrder. */
export function selectHomeSections(s: AppState): HomeSections {
  const cached = homeCache.get(s.bundles);
  if (cached) return cached;
  const sections: HomeSections = { day: [], week: [], month: [] };
  for (const b of bundlesWithStatus(s.bundles, 'active')) sections[b.habit.period].push(b.habit.id);
  homeCache.set(s.bundles, sections);
  return sections;
}

export function selectCompleted(s: AppState): string[] {
  const cached = completedCache.get(s.bundles);
  if (cached) return cached;
  const ids = bundlesWithStatus(s.bundles, 'completed').map((b) => b.habit.id);
  completedCache.set(s.bundles, ids);
  return ids;
}

export function selectArchived(s: AppState): string[] {
  const cached = archivedCache.get(s.bundles);
  if (cached) return cached;
  const ids = bundlesWithStatus(s.bundles, 'archived').map((b) => b.habit.id);
  archivedCache.set(s.bundles, ids);
  return ids;
}
