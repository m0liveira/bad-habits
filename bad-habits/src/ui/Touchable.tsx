import { Platform, Pressable, type PressableProps } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Pressable with a 48dp minimum target, a ripple on Android and an opacity dip on iOS.
 * `rippleColor` overrides the ripple where it would match the background.
 */
export function Touchable({
  minSize,
  rippleColor,
  style,
  hitSlop,
  ...rest
}: PressableProps & { minSize?: number; rippleColor?: string }) {
  const { colors, size } = useTheme();
  const min = minSize ?? size.touchMin;
  return (
    <Pressable
      {...rest}
      hitSlop={hitSlop ?? (min < size.touchMin ? 8 : undefined)}
      android_ripple={{ color: rippleColor ?? colors.primarySoft }}
      style={(state) => [
        { minWidth: min, minHeight: min },
        Platform.OS === 'ios' && state.pressed ? { opacity: 0.7 } : null,
        typeof style === 'function' ? style(state) : style,
      ]}
    />
  );
}
