import type { PlannedNotification } from '@/notifications/plan';
import { plannedTime, scheduledTime } from '@/notifications/scheduledTime';

export interface ScheduleRow {
  id: string;
  status: 'ok' | 'wrong time' | 'time unknown' | 'not in plan' | 'not scheduled';
  scheduledAt: string | null;
  plannedAt: string | null;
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
