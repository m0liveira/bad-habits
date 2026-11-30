import { todayISO } from '@/lib/clock';
import type { PlannedNotification } from './plan';

const clockTime = (hour: number, minute: number): string =>
  `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

/** When a planned notification fires, with the domain's weekdays (0-6 from Sunday). */
export function plannedTime(n: PlannedNotification): string {
  const time = clockTime(n.hour, n.minute);
  if (n.kind === 'evening') return `${n.date} ${time}`;
  return n.weekday === null ? `every day ${time}` : `weekday ${n.weekday} ${time}`;
}

/** When a one-off trigger read back from the phone fires. Null for any other shape. */
export function scheduledDate(trigger: unknown): Date | null {
  if (typeof trigger !== 'object' || trigger === null) return null;
  const { type, value } = trigger as Record<string, unknown>;
  return type === 'date' && typeof value === 'number' && Number.isFinite(value)
    ? new Date(value)
    : null;
}

/**
 * When a scheduled notification fires, written like `plannedTime`, read from the trigger shapes
 * Android returns (daily, weekly, date). Null for any other shape.
 */
export function scheduledTime(trigger: unknown): string | null {
  const at = scheduledDate(trigger);
  if (at) return `${todayISO(at)} ${clockTime(at.getHours(), at.getMinutes())}`;
  if (typeof trigger !== 'object' || trigger === null) return null;
  const { type, hour, minute, weekday } = trigger as Record<string, unknown>;
  if (typeof hour !== 'number' || typeof minute !== 'number') return null;
  if (type === 'daily') return `every day ${clockTime(hour, minute)}`;
  if (type === 'weekly' && typeof weekday === 'number') {
    return `weekday ${weekday - 1} ${clockTime(hour, minute)}`;
  }
  return null;
}
