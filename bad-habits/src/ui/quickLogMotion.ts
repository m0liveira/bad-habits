import { duration } from '@/theme/tokens';

/** Length of the check path `M20 6 9 17l-5-5` in its 24-unit view box (11 * sqrt(2) + 4 * sqrt(2) ~ 21.2, rounded up). */
export const CHECK_LENGTH = 23;
/** The check starts drawing this long after the fill starts. */
export const CHECK_DELAY_MS = 40;
export const CHECK_DRAW_MS = 200;

/** How long the button's fill takes: in when done, back out when undone, a short crossfade if reduced. */
export function fillDuration(done: boolean, reduced: boolean): number {
  if (reduced) return duration.reducedCrossfade;
  return done ? duration.log : duration.fast;
}
