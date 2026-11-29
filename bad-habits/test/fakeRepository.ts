import type { Decision, Habit, LogEntry, Reminder, Revision } from '@/domain/types';
import { DEVICE_SETTING_KEYS, isIncludedSettingKey } from '@/backup/backupFile';
import type { HabitBundle, HabitMetaPatch, Repository } from '@/data/repository';

/** In-memory Repository for store tests; mirrors the SQLite repository's behavior. */
export function createFakeRepository(): Repository {
  let habits: Habit[] = [];
  let revisions: Revision[] = [];
  let logs: LogEntry[] = [];
  let decisions: Decision[] = [];
  let reminders: Reminder[] = [];
  const settings = new Map<string, string>();

  const upsertReminder = (reminder: Reminder): void => {
    reminders = [...reminders.filter((r) => r.habitId !== reminder.habitId), reminder];
  };

  return {
    loadAll(): HabitBundle[] {
      return [...habits]
        .sort((a, b) => a.sortOrder - b.sortOrder || a.createdOn.localeCompare(b.createdOn))
        .map((habit) => ({
          habit,
          revisions: revisions
            .filter((r) => r.habitId === habit.id)
            .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom)),
          logs: logs.filter((l) => l.habitId === habit.id),
          decisions: decisions.filter((d) => d.habitId === habit.id),
          reminder: reminders.find((r) => r.habitId === habit.id) ?? null,
        }));
    },
    createHabit(habit, revision, reminder) {
      habits = [...habits, habit];
      revisions = [...revisions, revision];
      if (reminder) upsertReminder(reminder);
    },
    updateHabitMeta(id: string, patch: HabitMetaPatch) {
      habits = habits.map((h) => (h.id === id ? { ...h, ...patch } : h));
    },
    addRevision(revision) {
      revisions = [
        ...revisions.filter(
          (r) => !(r.habitId === revision.habitId && r.effectiveFrom === revision.effectiveFrom),
        ),
        revision,
      ];
    },
    upsertReminder,
    deleteHabit(id) {
      habits = habits.filter((h) => h.id !== id);
      revisions = revisions.filter((r) => r.habitId !== id);
      logs = logs.filter((l) => l.habitId !== id);
      decisions = decisions.filter((d) => d.habitId !== id);
      reminders = reminders.filter((r) => r.habitId !== id);
    },
    addLog(log) {
      logs = [...logs, log];
    },
    updateLog(id, value) {
      logs = logs.map((l) => (l.id === id ? { ...l, value } : l));
    },
    deleteLog(id) {
      logs = logs.filter((l) => l.id !== id);
    },
    addDecision(decision) {
      decisions = [...decisions, decision];
    },
    getSetting<T>(key: string): T | undefined {
      const raw = settings.get(key);
      return raw === undefined ? undefined : (JSON.parse(raw) as T);
    },
    setSetting<T>(key: string, value: T) {
      settings.set(key, JSON.stringify(value));
    },
    replaceAll(data) {
      habits = [...data.habits];
      revisions = [...data.revisions];
      reminders = [...data.reminders];
      logs = [...data.logs];
      decisions = [...data.decisions];
      for (const key of [...settings.keys()]) {
        if (!DEVICE_SETTING_KEYS.includes(key)) settings.delete(key);
      }
      const habitIds = new Set(data.habits.map((h) => h.id));
      for (const [key, value] of Object.entries(data.settings)) {
        if (isIncludedSettingKey(key, habitIds)) settings.set(key, JSON.stringify(value));
      }
    },
    transaction<T>(fn: () => T): T {
      return fn();
    },
  };
}
