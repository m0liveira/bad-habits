import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';
import { easeOut, useMotion } from './motion';

/** How long the selection pill takes to slide to another segment. */
export const PILL_MS = 180;

interface Box {
  x: number;
  width: number;
}

/**
 * Tracks where each segment sits and where the selected one is, for a pill that
 * slides behind the segments. The first measurement and any later resize place
 * it directly; only a change of `selected` slides (or jumps, with reduced motion).
 * Until `ready`, the selected segment draws its own fill.
 * Assumes a fixed set of segments: if the set changed so the same value moved to a new index,
 * the slide would target the old measurement until the new layout arrives.
 */
export function useSlidingPill(selected: number) {
  const { reduced } = useMotion();
  const boxes = useRef<Box[]>([]);
  const selectedRef = useRef(selected);
  const previous = useRef(selected);
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  const onSegmentLayout = useCallback(
    (index: number) => (e: LayoutChangeEvent) => {
      const { x: left, width: w } = e.nativeEvent.layout;
      boxes.current[index] = { x: left, width: w };
      if (index === selectedRef.current) {
        x.set(left);
        width.set(w);
        setReady(true);
      }
    },
    [x, width],
  );

  useEffect(() => {
    if (previous.current === selected) return;
    previous.current = selected;
    const box = boxes.current[selected];
    if (!box) return;
    if (reduced) {
      x.set(box.x);
      width.set(box.width);
      return;
    }
    const timing = { duration: PILL_MS, easing: easeOut };
    x.set(withTiming(box.x, timing));
    if (width.get() !== box.width) width.set(withTiming(box.width, timing));
  }, [selected, reduced, x, width]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }],
    width: width.get(),
  }));

  return { onSegmentLayout, ready, pillStyle };
}

/** The selection fill behind a segmented control's segments: `surface`, 1px `border`, `radius.sm`. */
export function SlidingPill(p: { style: ComponentProps<typeof Animated.View>['style'] }) {
  const { colors, radius, space } = useTheme();
  return (
    <Animated.View
      testID="segment-pill"
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: 0,
          top: space.xs,
          bottom: space.xs,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.sm,
        },
        p.style,
      ]}
    />
  );
}
