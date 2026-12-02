import { Easing, useReducedMotion } from 'react-native-reanimated';
import { duration, easing } from '@/theme/tokens';

/** The ease-out curve (`easing.out`) for UI motion. */
export const easeOut = Easing.bezier(...easing.out);

export interface Motion {
  reduced: boolean;
  enter: number;
  exit: number;
  log: number;
}

/** Animation durations in ms; with reduced motion every one becomes the short crossfade. */
export function useMotion(): Motion {
  const reduced = useReducedMotion();
  if (reduced) {
    const d = duration.reducedCrossfade;
    return { reduced, enter: d, exit: d, log: d };
  }
  return { reduced, enter: duration.sheetEnter, exit: duration.sheetExit, log: duration.log };
}
