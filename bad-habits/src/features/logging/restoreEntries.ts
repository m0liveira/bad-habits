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
 * Puts deleted entries back as they were. Skips one whose habit is gone, one that is already back,
 * and one of a yes/no habit whose period holds a mark made since it was deleted.
 */
export function restoreEntries(store: StoreApi<AppState>, deleted: readonly DeletedEntry[]): void {
  // Judged on the logs from before this restore, so entries coming back together never count as
  // new marks to each other.
  const before = store.getState().bundles;
  for (const { entry, keptIds } of deleted) {
    const bundle = before[entry.habitId];
    if (!bundle) continue;
    const { habit, logs } = bundle;
    if (logs.some((l) => l.id === entry.id)) continue;
    const markedAgain =
      habit.measure === 'check' &&
      periodLogs(habit, logs, entry.date).some((l) => !keptIds.has(l.id));
    if (!markedAgain) store.getState().restoreLog(entry);
  }
}
