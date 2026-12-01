import type { Kind, Period } from '@/domain/types';

/** The setting that remembers the closed groups (Home kinds and Completed years); device-local, never in a backup. */
export const CLOSED_GROUPS_KEY = 'home.closedGroups';

/** The id a closed group is remembered by: its tab and its kind, as in `week:build_up`. */
export function groupKey(period: Period, kind: Kind): string {
  return `${period}:${kind}`;
}

/** The id a closed year on the Completed shelf is remembered by, as in `finished:2026`. */
export function yearGroupKey(tab: 'finished' | 'archived', year: number): string {
  return `${tab}:${year}`;
}
