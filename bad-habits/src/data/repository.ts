import { and, asc, eq } from 'drizzle-orm';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type { Decision, Habit, LogEntry, Reminder, Revision } from '@/domain/types';
import {
  decisionFromRow,
  decisionToRow,
  habitFromRow,
  habitToRow,
  logFromRow,
  logToRow,
  reminderFromRow,
  reminderToRow,
  revisionFromRow,
  revisionToRow,
} from './mappers';
import * as schema from './schema';

export type Db = BaseSQLiteDatabase<'sync', unknown, typeof schema>;

export interface HabitBundle {
  habit: Habit;
  revisions: Revision[];
  logs: LogEntry[];
  decisions: Decision[];
  reminder: Reminder | null;
}

export type HabitMetaPatch = Partial<
  Pick<Habit, 'name' | 'icon' | 'unit' | 'why' | 'identity' | 'status' | 'sortOrder'>
>;

export interface Repository {
  loadAll(): HabitBundle[];
  createHabit(habit: Habit, revision: Revision, reminder: Reminder | null): void;
  updateHabitMeta(id: string, patch: HabitMetaPatch): void;
  /** Replaces an existing revision with the same habitId + effectiveFrom. */
  addRevision(revision: Revision): void;
  upsertReminder(reminder: Reminder): void;
  deleteHabit(id: string): void;
  addLog(log: LogEntry): void;
  updateLog(id: string, value: number): void;
  deleteLog(id: string): void;
  addDecision(decision: Decision): void;
  getSetting<T>(key: string): T | undefined;
  setSetting<T>(key: string, value: T): void;
  transaction<T>(fn: () => T): T;
}

const { habits, habitRevisions, reminders, logs, decisions, settings } = schema;

/**
 * How many repository transactions are open per database. expo-sqlite's drizzle session issues a
 * raw BEGIN, so a nested `db.transaction` throws; inner calls join the outer one instead.
 */
const openDepth = new WeakMap<Db, number>();

export function createRepository(db: Db): Repository {
  /** Re-entrant: only the outermost call opens a database transaction. */
  const transaction = <T>(fn: () => T): T => {
    const depth = openDepth.get(db) ?? 0;
    if (depth > 0) return fn();
    openDepth.set(db, 1);
    try {
      return db.transaction(() => fn());
    } finally {
      openDepth.delete(db);
    }
  };

  const upsertReminder = (reminder: Reminder): void => {
    const row = reminderToRow(reminder);
    db.insert(reminders)
      .values(row)
      .onConflictDoUpdate({ target: reminders.habitId, set: row })
      .run();
  };

  const addRevision = (revision: Revision): void => {
    transaction(() => {
      db.delete(habitRevisions)
        .where(
          and(
            eq(habitRevisions.habitId, revision.habitId),
            eq(habitRevisions.effectiveFrom, revision.effectiveFrom),
          ),
        )
        .run();
      db.insert(habitRevisions).values(revisionToRow(revision)).run();
    });
  };

  return {
    loadAll() {
      const habitRows = db
        .select()
        .from(habits)
        .orderBy(asc(habits.sortOrder), asc(habits.createdOn))
        .all();
      const revisionRows = db
        .select()
        .from(habitRevisions)
        .orderBy(asc(habitRevisions.effectiveFrom))
        .all();
      const logRows = db.select().from(logs).orderBy(asc(logs.date), asc(logs.createdAt)).all();
      const decisionRows = db
        .select()
        .from(decisions)
        .orderBy(asc(decisions.at), asc(decisions.seq))
        .all();
      const reminderRows = db.select().from(reminders).all();
      return habitRows.map((row) => {
        const reminder = reminderRows.find((r) => r.habitId === row.id);
        return {
          habit: habitFromRow(row),
          revisions: revisionRows.filter((r) => r.habitId === row.id).map(revisionFromRow),
          logs: logRows.filter((l) => l.habitId === row.id).map(logFromRow),
          decisions: decisionRows.filter((d) => d.habitId === row.id).map(decisionFromRow),
          reminder: reminder ? reminderFromRow(reminder) : null,
        };
      });
    },
    createHabit(habit, revision, reminder) {
      transaction(() => {
        db.insert(habits).values(habitToRow(habit)).run();
        db.insert(habitRevisions).values(revisionToRow(revision)).run();
        if (reminder) upsertReminder(reminder);
      });
    },
    updateHabitMeta(id, patch) {
      if (Object.keys(patch).length === 0) return;
      db.update(habits).set(patch).where(eq(habits.id, id)).run();
    },
    addRevision,
    upsertReminder,
    deleteHabit(id) {
      db.delete(habits).where(eq(habits.id, id)).run();
    },
    addLog(log) {
      db.insert(logs).values(logToRow(log)).run();
    },
    updateLog(id, value) {
      db.update(logs).set({ value }).where(eq(logs.id, id)).run();
    },
    deleteLog(id) {
      db.delete(logs).where(eq(logs.id, id)).run();
    },
    addDecision(decision) {
      db.insert(decisions).values(decisionToRow(decision)).run();
    },
    getSetting<T>(key: string): T | undefined {
      const row = db.select().from(settings).where(eq(settings.key, key)).get();
      return row ? (JSON.parse(row.value) as T) : undefined;
    },
    setSetting<T>(key: string, value: T) {
      const json = JSON.stringify(value);
      db.insert(settings)
        .values({ key, value: json })
        .onConflictDoUpdate({ target: settings.key, set: { value: json } })
        .run();
    },
    transaction,
  };
}
