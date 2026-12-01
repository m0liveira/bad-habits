import type { StoreApi } from 'zustand';
import type { LogEntry, Measure } from '@/domain/types';
import { periodLogs } from '@/domain/yesNo';
import type { AppState } from '@/state/store';

/** A deleted entry, and the ids of the logs its habit still had right after the deletion. */
export interface DeletedEntry {
  entry: LogEntry;
  keptIds: ReadonlySet<string>;
}

/** Call right after deleting `entries` (of one habit): notes what was left beside them. */
export function deletedEntries(
  store: StoreApi<AppState>,
  entries: readonly LogEntry[],
): DeletedEntry[] {
  const logs = entries.length > 0 ? store.getState().bundles[entries[0].habitId]?.logs : undefined;
  const keptIds = new Set(logs?.map((l) => l.id));
  return entries.map((entry) => ({ entry, keptIds }));
}

/**
 * What one Undo holds after another deletion. A yes/no habit adds only entries that were there
 * beside all the held ones; undoing a new mark starts over, so it is still one entry to restore.
 */
export function holdDeleted(
  held: readonly DeletedEntry[],
  next: readonly DeletedEntry[],
  measure: Measure | undefined,
): DeletedEntry[] {
  const together = held.every((h) => next.every((n) => h.keptIds.has(n.entry.id)));
  return measure === 'check' && !together ? [...next] : [...held, ...next];
}

/**
 * The deleted entries Undo would put back now, in order. Leaves out one whose habit is gone, one
 * that is already back, and one of a yes/no habit whose period holds a mark made since it was
 * deleted.
 */
export function restorable(
  bundles: AppState['bundles'],
  deleted: readonly DeletedEntry[],
): DeletedEntry[] {
  return deleted.filter(({ entry, keptIds }) => {
    const bundle = bundles[entry.habitId];
    if (!bundle) return false;
    const { habit, logs } = bundle;
    if (logs.some((l) => l.id === entry.id)) return false;
    const markedAgain =
      habit.measure === 'check' &&
      periodLogs(habit, logs, entry.date).some((l) => !keptIds.has(l.id));
    return !markedAgain;
  });
}

/** Puts back, as they were, the deleted entries that are still `restorable`. */
export function restoreEntries(store: StoreApi<AppState>, deleted: readonly DeletedEntry[]): void {
  // All judged on the logs from before this restore, so entries coming back together never count
  // as new marks to each other.
  for (const { entry } of restorable(store.getState().bundles, deleted)) {
    store.getState().restoreLog(entry);
  }
}
