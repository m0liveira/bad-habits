import type { StoreApi } from 'zustand';
import type { LogEntry } from '@/domain/types';
import { periodLogs } from '@/domain/yesNo';
import type { AppState } from '@/state/store';

/**
 * Puts deleted entries back as they were. Skips one whose habit is gone, one that is already back,
 * and one of a yes/no habit whose period has been marked again in the meantime.
 */
export function restoreEntries(store: StoreApi<AppState>, entries: readonly LogEntry[]): void {
  // Judged on the logs from before this restore: the marks of an old habit with a target above 1
  // come back together, so one must not block the next.
  const before = store.getState().bundles;
  for (const entry of entries) {
    const bundle = before[entry.habitId];
    if (!bundle) continue;
    const { habit, logs } = bundle;
    if (logs.some((l) => l.id === entry.id)) continue;
    if (habit.measure === 'check' && periodLogs(habit, logs, entry.date).length > 0) continue;
    store.getState().restoreLog(entry);
  }
}
