/** How long a press lasts before it counts up instead. */
export const HOLD_START_MS = 400;
/** How far (dp) the finger may leave the button before the hold is cancelled. */
export const HOLD_CANCEL_SLOP = 24;

/** Wait before the count goes up from `count`: slow enough to stop on a number, quick from 10. */
export function nextTickMs(count: number): number {
  return count < 10 ? 333 : 120;
}

/** Whether a finger at (`x`, `y`), from the top left of a `size` square, has left it for good. */
export function isOffButton(x: number, y: number, size: number): boolean {
  const min = -HOLD_CANCEL_SLOP;
  const max = size + HOLD_CANCEL_SLOP;
  return x < min || x > max || y < min || y > max;
}
