import { useReducedMotion } from 'react-native-reanimated';
import { duration } from '@/theme/tokens';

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
