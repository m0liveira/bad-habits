import { useEffect, useRef, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type EasingFunction,
  type SharedValue,
} from 'react-native-reanimated';
import { useMotion } from '@/ui/motion';

/** The ease an entrance settles with, unless it pops. Module constants keep effects stable. */
export const SETTLE: EasingFunction = Easing.out(Easing.cubic);
export const LINEAR: EasingFunction = Easing.linear;
export const POP: EasingFunction = Easing.out(Easing.back(2));

/**
 * Onboarding's timings, in ms. Each art plays in about 0.6–0.9 s from the moment its page becomes
 * the current one; the words ease in just after the art starts.
 */
export const ONBOARDING_MOTION = {
  /**
   * A page that is left keeps its finished picture this long before going back to its start, so
   * it never empties while Next slides it away (a swipe has already moved it off screen).
   */
  resetAfter: 400,
  words: { at: 300, length: 350 },
  dots: 250,
  /** The current dot stretches by up to this much of its length between two pages. */
  dotStretch: 0.5,
  hello: { grow: 550, blinkAt: 600 },
  levels: { rise: 300, stagger: 120, currentAt: 420 },
  misses: { fill: 220, stagger: 80, comebackAt: 560, pop: 300 },
  why: { firstAt: 100, secondAt: 400, length: 350 },
} as const;

/**
 * A 0 → 1 progress that plays (after `delay`, over `duration`) each time `active` turns true. While
 * inactive it holds 0, the starting picture, never a half-drawn one: a page seen mid-swipe plays on
 * arrival. Turning inactive cancels it; so does unmounting. Reduced motion: 1 at once, always, with
 * no animation. Pass module-level easings (a new function each render would restart it).
 */
export function useEntrance(
  active: boolean,
  delay: number,
  duration: number,
  easing: EasingFunction = SETTLE,
): SharedValue<number> {
  const { reduced } = useMotion();
  const progress = useSharedValue(reduced ? 1 : 0);
  const played = useRef(false);
  useEffect(() => {
    if (reduced) {
      progress.set(1);
      return;
    }
    if (!active) {
      if (played.current) {
        played.current = false;
        progress.set(withDelay(ONBOARDING_MOTION.resetAfter, withTiming(0, { duration: 0 })));
      } else {
        // Never played here (or reduced motion was just turned off): the start, at once.
        progress.set(0);
      }
    } else {
      played.current = true;
      progress.set(0);
      progress.set(withDelay(delay, withTiming(1, { duration, easing })));
    }
    return () => cancelAnimation(progress);
  }, [active, reduced, delay, duration, easing, progress]);
  return progress;
}

/** Children that fade in and slide `dx`/`dy` dp into place, as `useEntrance` plays. */
export function EaseIn(p: {
  active: boolean;
  delay: number;
  duration: number;
  dx?: number;
  dy?: number;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const progress = useEntrance(p.active, p.delay, p.duration);
  const dx = p.dx ?? 0;
  const dy = p.dy ?? 0;
  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateX: (1 - progress.value) * dx },
      { translateY: (1 - progress.value) * dy },
    ],
  }));
  return (
    <Animated.View testID={p.testID} style={[p.style, style]}>
      {p.children}
    </Animated.View>
  );
}
