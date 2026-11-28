import { useMemo, useSyncExternalStore } from 'react';
import { Check, Plus } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { hapticLight } from '@/lib/feedback';
import { defaultSettings, useOptionalStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { useMotion } from './motion';
import { Text } from './Text';
import { Touchable } from './Touchable';

const noopSubscribe = (): (() => void) => () => {};

/** Currency symbol from the store settings, falling back to the default currency. */
function useCurrencySymbol(): string {
  const store = useOptionalStoreApi();
  const currency = useSyncExternalStore(store ? store.subscribe : noopSubscribe, () =>
    store ? store.getState().settings.currency : defaultSettings.currency,
  );
  return useMemo(() => {
    const parts = new Intl.NumberFormat('en', { style: 'currency', currency }).formatToParts(0);
    return parts.find((part) => part.type === 'currency')?.value ?? currency;
  }, [currency]);
}

/** The 48dp circular log button. Springs from 0.92 to 1 on press and gives a light haptic. */
export function QuickLogButton(p: {
  glyph: 'check' | 'plus' | 'plusOne' | 'plusAmount';
  done: boolean;
  onPress(): void;
  accessibilityLabel: string;
  testID?: string;
}) {
  const { colors, radius, size } = useTheme();
  const symbol = useCurrencySymbol();
  const { reduced } = useMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const fg = p.done ? 'onPrimary' : 'primary';
  const color = colors[fg];

  const glyph =
    p.done || p.glyph === 'check' ? (
      <Check testID="icon-check" size={size.icon} strokeWidth={1.75} color={color} />
    ) : p.glyph === 'plus' ? (
      <Plus testID="icon-plus" size={size.icon} strokeWidth={1.75} color={color} />
    ) : p.glyph === 'plusOne' ? (
      <Text variant="label" color={fg} numeric>
        +1
      </Text>
    ) : (
      <>
        <Plus testID="icon-plus" size={size.icon / 2} strokeWidth={1.75} color={color} />
        <Text variant="label" color={fg}>
          {symbol}
        </Text>
      </>
    );

  return (
    <Animated.View style={animated}>
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={p.accessibilityLabel}
        accessibilityState={{ selected: p.done }}
        testID={p.testID}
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
          borderRadius: radius.pill,
          backgroundColor: p.done ? colors.primary : colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
        }}
      >
        {glyph}
      </Touchable>
    </Animated.View>
  );
}
