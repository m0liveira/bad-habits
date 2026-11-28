import { Platform, Pressable, type PressableProps } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Pressable with a 48dp minimum target, a soft-green ripple on Android clipped to its own rounded
 * shape (`radius`, default `radius.md`; an explicit `borderRadius` in `style` wins) and an opacity
 * dip on iOS. `rippleColor` overrides the ripple where it would match the background.
 */
export function Touchable({
  minSize,
  rippleColor,
  radius: radiusProp,
  style,
  hitSlop,
  ...rest
}: PressableProps & { minSize?: number; rippleColor?: string; radius?: number }) {
  const { colors, radius, size } = useTheme();
  const min = minSize ?? size.touchMin;
  return (
    <Pressable
      {...rest}
      hitSlop={hitSlop ?? (min < size.touchMin ? 8 : undefined)}
      android_ripple={{
        color: rippleColor ?? colors.primarySoft,
        borderless: false,
        foreground: true,
      }}
      style={(state) => [
        {
          minWidth: min,
          minHeight: min,
          overflow: 'hidden',
          borderRadius: radiusProp ?? radius.md,
        },
        Platform.OS === 'ios' && state.pressed ? { opacity: 0.7 } : null,
        typeof style === 'function' ? style(state) : style,
      ]}
    />
  );
}
