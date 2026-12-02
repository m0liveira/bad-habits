import { useEffect, useState } from 'react';
import {
  StyleSheet,
  useWindowDimensions,
  View,
  type AccessibilityRole,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import type { ColorToken, TypeVariant } from '@/theme/tokens';
import { useMotion } from './motion';
import { Text } from './Text';

const DP_PER_SECOND = 30;
const MIN_SLIDE_MS = 1200;
const REST_MS = 2000;
const END_MS = 1500;

/** Wider than the longest title at the largest font size, so it never limits the measured copy. */
const MEASURE_SPACE = 4000;

/** Copies are for the eyes only: touches pass through and screen readers skip them. */
const copyProps = {
  pointerEvents: 'none',
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/** How far and how long to slide; null when nothing should move (an overflow under 1 dp fits). */
export function slidePlan(p: {
  textWidth: number;
  boxWidth: number;
  reducedMotion: boolean;
}): null | { distance: number; slideMs: number } {
  const distance = p.textWidth - p.boxWidth;
  if (p.reducedMotion || distance < 1) return null;
  return {
    distance,
    slideMs: Math.max(MIN_SLIDE_MS, Math.round((distance / DP_PER_SECOND) * 1000)),
  };
}

/**
 * A name or title on one line. Text that doesn't fit ends in "…" and, after a pause, slides to its
 * end and back, over and over; text that fits never moves. With reduced motion it stays at "…".
 *
 * Screen readers get one text node with the full text: the copies that measure, rest and move are
 * hidden from them. That node stays in place, turned transparent while the copies show (opacity 0
 * would take it away from screen readers).
 */
export function SlidingText(p: {
  children: string;
  variant?: TypeVariant;
  color?: ColorToken;
  style?: StyleProp<TextStyle>;
  accessibilityRole?: AccessibilityRole;
}) {
  const { children, variant, color, style } = p;
  const { fontScale } = useWindowDimensions();
  const { reduced } = useMotion();
  const [reportedWidth, setBoxWidth] = useState<number | null>(null);
  // A hidden list can report a width of 0: that is not a measurement, so nothing slides.
  const boxWidth = reportedWidth === 0 ? null : reportedWidth;
  const [measured, setMeasured] = useState<{ key: string; width: number } | null>(null);
  // A width only counts for the text and font size it was measured with; the key also remounts
  // the measuring copy, so it reports even when the new width equals the old one.
  const key = `${fontScale}|${children}`;
  const textWidth = measured?.key === key ? measured.width : null;
  const overflow = textWidth === null || boxWidth === null ? 0 : textWidth - boxWidth;
  const plan =
    textWidth === null || boxWidth === null
      ? null
      : slidePlan({ textWidth, boxWidth, reducedMotion: reduced });

  const offset = useSharedValue(0);
  const distance = plan?.distance ?? 0;
  const slideMs = plan?.slideMs ?? 0;
  useEffect(() => {
    if (distance === 0) return;
    const slide = { duration: slideMs, easing: Easing.linear };
    offset.set(
      withRepeat(
        withSequence(
          withDelay(REST_MS, withTiming(distance, slide)),
          withDelay(END_MS, withTiming(0, slide)),
        ),
        -1,
      ),
    );
    return () => {
      cancelAnimation(offset);
      offset.set(0);
    };
  }, [key, distance, slideMs, offset]);

  const restStyle = useAnimatedStyle(() => ({ opacity: offset.value > 0 ? 0 : 1 }));
  const movingStyle = useAnimatedStyle(() => ({
    opacity: offset.value > 0 ? 1 : 0,
    transform: [{ translateX: -offset.value }],
  }));

  return (
    <View
      testID="sliding-box"
      onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)}
      style={styles.box}
    >
      <Text
        variant={variant}
        color={color}
        numberOfLines={1}
        ellipsizeMode="tail"
        accessibilityRole={p.accessibilityRole}
        accessibilityLabel={children}
        style={[
          style,
          plan ? styles.transparent : null,
          // Under 1 dp too wide: give it that last bit instead of an ellipsis that never slides.
          textWidth !== null && overflow > 0 && overflow < 1 ? { width: textWidth } : null,
        ]}
      >
        {children}
      </Text>
      <View {...copyProps} testID="sliding-measure-space" style={styles.measureSpace}>
        <Text
          key={key}
          testID="sliding-measure"
          variant={variant}
          numberOfLines={1}
          onLayout={(e) => setMeasured({ key, width: e.nativeEvent.layout.width })}
          style={[style, styles.natural]}
        >
          {children}
        </Text>
      </View>
      {plan && textWidth !== null ? (
        <>
          <Animated.View
            {...copyProps}
            testID="sliding-rest"
            style={[StyleSheet.absoluteFill, restStyle]}
          >
            <Text
              variant={variant}
              color={color}
              numberOfLines={1}
              ellipsizeMode="tail"
              style={style}
            >
              {children}
            </Text>
          </Animated.View>
          <Animated.View
            {...copyProps}
            testID="sliding-copy"
            // A little wider than the text, so rounding never cuts its last word.
            style={[styles.moving, { width: Math.ceil(textWidth) + 1 }, movingStyle]}
          >
            <Text variant={variant} color={color} numberOfLines={1} style={style}>
              {children}
            </Text>
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { minWidth: 0, overflow: 'hidden' },
  // Not 'transparent': that is ARGB 0, which Android takes as no colour and draws the text black.
  transparent: { color: 'rgba(255, 255, 255, 0)' },
  measureSpace: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: MEASURE_SPACE,
    flexDirection: 'row',
    opacity: 0,
  },
  natural: { flexGrow: 0, flexShrink: 0 },
  moving: { position: 'absolute', top: 0, left: 0 },
});
