import { Check, Plus } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { hapticLight } from '@/lib/feedback';
import { useTheme } from '@/theme/ThemeProvider';
import { useMotion } from './motion';
import { Touchable } from './Touchable';

/**
 * The log button on a habit: a 44dp rounded square (48dp touch target through `hitSlop`) with "+"
 * for every measure and a check mark for Yes/No; it fills once the period is done. Springs from
 * 0.92 to 1 on press and gives a light haptic.
 */
export function QuickLogButton(p: {
  glyph: 'check' | 'plus';
  done: boolean;
  onPress(): void;
  accessibilityLabel: string;
  testID?: string;
}) {
  const { colors, radius, size } = useTheme();
  const { reduced } = useMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const color = p.done ? colors.onPrimary : colors.primary;
  const Glyph = p.glyph === 'check' ? Check : Plus;

  return (
    <Animated.View style={animated}>
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={p.accessibilityLabel}
        accessibilityState={{ selected: p.done }}
        testID={p.testID}
        minSize={size.quickLog}
        hitSlop={Math.max(0, (size.touchMin - size.quickLog) / 2)}
        radius={radius.md}
        // The resting background is primarySoft, so the default ripple would not show.
        rippleColor={colors.border}
        onPressIn={() => {
          if (!reduced) scale.set(0.92);
        }}
        onPressOut={() => {
          if (!reduced) scale.set(withSpring(1));
        }}
        onPress={() => {
          hapticLight();
          p.onPress();
        }}
        style={{
          width: size.quickLog,
          height: size.quickLog,
          borderRadius: radius.md,
          backgroundColor: p.done ? colors.primary : colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Glyph
          testID={p.glyph === 'check' ? 'icon-check' : 'icon-plus'}
          size={size.icon}
          strokeWidth={1.75}
          color={color}
        />
      </Touchable>
    </Animated.View>
  );
}
