import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';
import { useMotion } from './motion';

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/**
 * Progress toward `max`. The fill is a full-width bar scaled on X around its
 * left edge (a translateX offset keeps the origin on the left), so only
 * transforms animate, never width.
 */
export function ProgressBar(p: {
  value: number;
  max: number;
  pace?: number;
  tone: 'onPace' | 'behind' | 'over';
  accessibilityLabel: string;
  testID?: string;
}) {
  const { colors, radius, size } = useTheme();
  const { t } = useTranslation();
  const motion = useMotion();
  const [width, setWidth] = useState(0);
  const ratio = p.max > 0 ? clamp01(p.value / p.max) : 0;
  const progress = useSharedValue(ratio);
  useEffect(() => {
    // Reduced motion jumps straight to the final state.
    progress.set(motion.reduced ? ratio : withTiming(ratio, { duration: motion.log }));
  }, [ratio, motion.log, motion.reduced, progress]);
  const fillStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: (-width * (1 - progress.value)) / 2 },
      { scaleX: Math.max(progress.value, 0.0001) },
    ],
  }));
  const fillColor = { onPace: colors.primary, behind: colors.behind, over: colors.miss }[p.tone];
  const paceLeft =
    p.pace !== undefined && p.max > 0
      ? Math.min(
          Math.max(clamp01(p.pace / p.max) * width - size.paceTickW / 2, 0),
          Math.max(width - size.paceTickW, 0),
        )
      : 0;
  const text =
    p.tone === 'behind'
      ? t('a11y.behindPace')
      : p.tone === 'over'
        ? t('a11y.overLimit')
        : undefined;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={p.accessibilityLabel}
      accessibilityValue={{ min: 0, max: p.max, now: Math.min(Math.max(p.value, 0), p.max), text }}
      testID={p.testID}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: size.paceTickH, justifyContent: 'center' }}
    >
      <View
        style={{
          height: size.progressBar,
          borderRadius: radius.pill,
          backgroundColor: colors.track,
          overflow: 'hidden',
        }}
      >
        <Animated.View
          testID={p.testID ? `${p.testID}-fill` : undefined}
          style={[
            { height: size.progressBar, width: '100%', backgroundColor: fillColor },
            fillStyle,
          ]}
        />
      </View>
      {p.pace !== undefined ? (
        <View
          testID="pace-tick"
          style={{
            position: 'absolute',
            left: paceLeft,
            width: size.paceTickW,
            height: size.paceTickH,
            backgroundColor: colors.ink,
            opacity: 0.6,
          }}
        />
      ) : null}
    </View>
  );
}
