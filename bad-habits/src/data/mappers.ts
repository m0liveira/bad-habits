import type {
  Decision,
  DecisionPayload,
  DecisionType,
  Habit,
  HabitStatus,
  Kind,
  LogEntry,
  Measure,
  Period,
  Reminder,
  Revision,
  Weekday,
} from '@/domain/types';
import type { decisions, habitRevisions, habits, logs, reminders } from './schema';

type HabitRow = typeof habits.$inferSelect;
type RevisionRow = typeof habitRevisions.$inferSelect;
type ReminderRow = typeof reminders.$inferSelect;
type LogRow = typeof logs.$inferSelect;
type DecisionRow = typeof decisions.$inferSelect;

export const habitFromRow = (r: HabitRow): Habit => ({
  id: r.id,
  name: r.name,
  icon: r.icon,
  unit: r.unit,
  unitOne: r.unitOne,
  kind: r.kind as Kind,
  measure: r.measure as Measure,
  period: r.period as Period,
  weekStart: r.weekStart as Weekday,
  why: r.why,
  identity: r.identity,
  createdOn: r.createdOn,
  status: r.status as HabitStatus,
  sortOrder: r.sortOrder,
});

/** The unused emoji column is written empty. */
export const habitToRow = (h: Habit): HabitRow => ({ ...h, emoji: '' });

export const revisionFromRow = (r: RevisionRow): Revision => ({
  id: r.id,
  habitId: r.habitId,
  effectiveFrom: r.effectiveFrom,
  finalGoal: r.finalGoal,
  startPercent: r.startPercent,
  startTarget: r.startTarget,
  baseline: r.baseline,
  limit: r.limitValue,
  target: r.target,
  finalTotal: r.finalTotal,
  endless: r.endless,
});

export const revisionToRow = (r: Revision): RevisionRow => ({
  id: r.id,
  habitId: r.habitId,
  effectiveFrom: r.effectiveFrom,
  finalGoal: r.finalGoal,
  startPercent: r.startPercent,
  startTarget: r.startTarget,
  baseline: r.baseline,
  limitValue: r.limit,
  target: r.target,
  finalTotal: r.finalTotal,
  endless: r.endless,
});

export const reminderFromRow = (r: ReminderRow): Reminder => ({ ...r });

export const reminderToRow = (r: Reminder): ReminderRow => ({ ...r });

export const logFromRow = (r: LogRow): LogEntry => ({ ...r });

export const logToRow = (l: LogEntry): LogRow => ({ ...l });

export const decisionFromRow = (r: DecisionRow): Decision => ({
  id: r.id,
  habitId: r.habitId,
  type: r.type as DecisionType,
  at: r.at,
  payload: r.payload === null ? null : (JSON.parse(r.payload) as DecisionPayload),
  seq: r.seq,
});

export const decisionToRow = (d: Decision): DecisionRow => ({
  id: d.id,
  habitId: d.habitId,
  type: d.type,
  at: d.at,
  payload: d.payload === null ? null : JSON.stringify(d.payload),
  seq: d.seq,
});
