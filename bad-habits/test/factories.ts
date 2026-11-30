import { addDays, compareISO } from '@/domain/engine/periods';
import type {
  Decision,
  DecisionPayload,
  DecisionType,
  Habit,
  ISODate,
  LogEntry,
  Revision,
} from '@/domain/types';

let counter = 0;
const nextId = (prefix: string): string => `${prefix}-${++counter}`;

export function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'habit-1',
    name: 'Read',
    icon: 'book-open',
    unit: null,
    unitOne: null,
    kind: 'build_up',
    measure: 'minutes',
    period: 'day',
    weekStart: 1,
    why: null,
    identity: null,
    createdOn: '2026-11-01',
    status: 'active',
    sortOrder: 0,
    ...overrides,
  };
}

export function makeRevision(overrides: Partial<Revision> = {}): Revision {
  return {
    id: 'rev-1',
    habitId: 'habit-1',
    effectiveFrom: '2026-11-01',
    finalGoal: 30,
    startPercent: 20,
    startTarget: null,
    baseline: null,
    limit: null,
    target: null,
    finalTotal: null,
    endless: false,
    ...overrides,
  };
}

export function makeLog(date: ISODate, value: number, habitId: string = makeHabit().id): LogEntry {
  return {
    id: nextId(`log-${date}`),
    habitId,
    date,
    value,
    createdAt: `${date}T12:00:00.000Z`,
  };
}

export function makeDecision(
  type: DecisionType,
  at: ISODate,
  payload: DecisionPayload = null,
): Decision {
  const id = nextId(`decision-${type}`);
  return { id, habitId: makeHabit().id, type, at, payload, seq: counter };
}

export function dailyLogs(
  from: ISODate,
  to: ISODate,
  value: number,
  habitId: string = makeHabit().id,
): LogEntry[] {
  const logs: LogEntry[] = [];
  for (let d = from; compareISO(d, to) <= 0; d = addDays(d, 1)) {
    logs.push(makeLog(d, value, habitId));
  }
  return logs;
}
