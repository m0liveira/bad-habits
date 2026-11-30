import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const habits = sqliteTable('habits', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /** Unused since icons replaced emoji; kept so no migration has to rebuild the table. */
  emoji: text('emoji').notNull(),
  icon: text('icon').notNull().default('unknown'),
  /** What a count habit counts, like "pages"; null for other measures. */
  unit: text('unit'),
  /** One of what it counts, like "page"; null derives it from `unit`. */
  unitOne: text('unit_one'),
  kind: text('kind').notNull(),
  measure: text('measure').notNull(),
  period: text('period').notNull(),
  weekStart: integer('week_start').notNull(),
  why: text('why'),
  identity: text('identity'),
  createdOn: text('created_on').notNull(),
  status: text('status').notNull(),
  sortOrder: integer('sort_order').notNull(),
});

export const habitRevisions = sqliteTable('habit_revisions', {
  id: text('id').primaryKey(),
  habitId: text('habit_id')
    .notNull()
    .references(() => habits.id, { onDelete: 'cascade' }),
  effectiveFrom: text('effective_from').notNull(),
  finalGoal: integer('final_goal'),
  startPercent: integer('start_percent'),
  startTarget: integer('start_target'),
  baseline: integer('baseline'),
  limitValue: integer('limit_value'),
  target: integer('target'),
  finalTotal: integer('final_total'),
  endless: integer('endless', { mode: 'boolean' }).notNull(),
});

export const reminders = sqliteTable('reminders', {
  habitId: text('habit_id')
    .primaryKey()
    .references(() => habits.id, { onDelete: 'cascade' }),
  enabled: integer('enabled', { mode: 'boolean' }).notNull(),
  time: text('time').notNull(),
  daysMask: integer('days_mask').notNull(),
  whenWhere: text('when_where'),
});

export const logs = sqliteTable(
  'logs',
  {
    id: text('id').primaryKey(),
    habitId: text('habit_id')
      .notNull()
      .references(() => habits.id, { onDelete: 'cascade' }),
    date: text('date').notNull(),
    value: integer('value').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('logs_habit_date_idx').on(t.habitId, t.date)],
);

export const decisions = sqliteTable('decisions', {
  id: text('id').primaryKey(),
  habitId: text('habit_id')
    .notNull()
    .references(() => habits.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  at: text('at').notNull(),
  payload: text('payload'),
  seq: integer('seq').notNull().default(0),
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
