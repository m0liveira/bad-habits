import { parseISO } from '@/domain/engine';
import { RECAP_OPENS } from '@/domain/recap';
import type { ISODate } from '@/domain/types';

/** Set once a year's review has opened by itself, so it never opens on its own again. */
export const autoShownKey = (year: number) => `recap.autoShown.${year}`;

/**
 * The year whose review may open by itself on `today`: the current year from Dec 26 to Dec 31,
 * the previous year through January, else null.
 */
export function autoOpenYear(today: ISODate): number | null {
  const { y, m, d } = parseISO(today);
  if (m === RECAP_OPENS.month && d >= RECAP_OPENS.day) return y;
  if (m === 1) return y - 1;
  return null;
}

/**
 * Whether the app was started by a shared-habit link (`badhabits://share?h=…`, the route
 * `app/share.tsx`). Other start links, such as the development launcher's, are not.
 */
export function isShareLink(url: string): boolean {
  return /^badhabits:\/{2,3}share(?:[/?#]|$)/i.test(url);
}

/** Home, Completed and Settings: the only screens a later check may open the review over. */
export const TAB_PATHS: readonly string[] = ['/', '/completed', '/settings'];
