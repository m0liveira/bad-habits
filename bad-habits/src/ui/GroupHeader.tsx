import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ChevronDown } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { useMotion } from '@/ui/motion';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';

/**
 * A heading that opens and closes its group: a kind on Home, a year on Completed. Looks like
 * `SectionHeader`, with a chevron beside the title that points down when open and right when closed.
 */
export function GroupHeader(p: {
  title: string;
  trailing?: string;
  closed: boolean;
  onToggle(): void;
}) {
  const { colors, size, space } = useTheme();
  const motion = useMotion();
  const turn = useSharedValue(p.closed ? 1 : 0);
  useEffect(() => {
    const to = p.closed ? 1 : 0;
    // Reduced motion jumps straight to the final state.
    turn.set(motion.reduced ? to : withTiming(to, { duration: motion.log }));
  }, [p.closed, motion.log, motion.reduced, turn]);
  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-90 * turn.value}deg` }],
  }));
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={p.trailing ? `${p.title}, ${p.trailing}` : p.title}
      accessibilityState={{ expanded: !p.closed }}
      onPress={p.onToggle}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <View
        testID="group-title"
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 1 }}
      >
        <Text variant="overline" color="inkMuted" style={{ flexShrink: 1 }}>
          {p.title}
        </Text>
        <Animated.View testID="group-chevron" style={chevronStyle}>
          <ChevronDown size={size.icon} strokeWidth={1.75} color={colors.inkMuted} />
        </Animated.View>
      </View>
      {p.trailing ? (
        <Text variant="overline" color="inkMuted">
          {p.trailing}
        </Text>
      ) : null}
    </Touchable>
  );
}
