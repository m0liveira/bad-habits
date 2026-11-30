import { todayISO } from '@/lib/clock';
import type { PlannedNotification } from '@/notifications/plan';

export interface ScheduleRow {
  id: string;
  status: 'ok' | 'wrong time' | 'time unknown' | 'not in plan' | 'not scheduled';
  scheduledAt: string | null;
  plannedAt: string | null;
}

const clockTime = (hour: number, minute: number): string =>
  `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

/** When a planned notification fires, with the domain's weekdays (0-6 from Sunday). */
function plannedTime(n: PlannedNotification): string {
  const time = clockTime(n.hour, n.minute);
  if (n.kind === 'evening') return `${n.date} ${time}`;
  return n.weekday === null ? `every day ${time}` : `weekday ${n.weekday} ${time}`;
}

/**
 * When a scheduled notification fires, written like `plannedTime`, read from the trigger shapes
 * Android returns (daily, weekly, date). Null for any other shape.
 */
function scheduledTime(trigger: unknown): string | null {
  if (typeof trigger !== 'object' || trigger === null) return null;
  const { type, hour, minute, weekday, value } = trigger as Record<string, unknown>;
  if (type === 'date' && typeof value === 'number' && Number.isFinite(value)) {
    const at = new Date(value);
    return `${todayISO(at)} ${clockTime(at.getHours(), at.getMinutes())}`;
  }
  if (typeof hour !== 'number' || typeof minute !== 'number') return null;
  if (type === 'daily') return `every day ${clockTime(hour, minute)}`;
  if (type === 'weekly' && typeof weekday === 'number') {
    return `weekday ${weekday - 1} ${clockTime(hour, minute)}`;
  }
  return null;
}

/** Every scheduled notification against the plan, then the planned ones that are missing. */
export function compareSchedule(
  scheduled: { identifier: string; trigger: unknown }[],
  plan: PlannedNotification[],
): ScheduleRow[] {
  const planned = new Map<string, string>(plan.map((n) => [n.id, plannedTime(n)]));
  const rows = scheduled.map(({ identifier: id, trigger }): ScheduleRow => {
    const scheduledAt = scheduledTime(trigger);
    const plannedAt = planned.get(id) ?? null;
    let status: ScheduleRow['status'];
    if (plannedAt === null) status = 'not in plan';
    else if (scheduledAt === null) status = 'time unknown';
    else status = scheduledAt === plannedAt ? 'ok' : 'wrong time';
    return { id, status, scheduledAt, plannedAt };
  });
  const present = new Set(scheduled.map((n) => n.identifier));
  for (const [id, plannedAt] of planned) {
    if (!present.has(id)) rows.push({ id, status: 'not scheduled', scheduledAt: null, plannedAt });
  }
  return rows;
}
