import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';
import { Touchable } from './Touchable';

/** Bottom message with an optional action (e.g. Undo). Hides itself after `durationMs`. */
export function Snackbar(p: {
  message: string;
  actionLabel?: string;
  onAction?(): void;
  visible: boolean;
  onHide(): void;
  durationMs?: number;
}) {
  const { colors, radius, space, size } = useTheme();
  const insets = useSafeAreaInsets();
  const onHide = useRef(p.onHide);
  useEffect(() => {
    onHide.current = p.onHide;
  });
  const { visible, durationMs = 5000 } = p;

  useEffect(() => {
    if (!visible) return undefined;
    const timer = setTimeout(() => onHide.current(), durationMs);
    return () => clearTimeout(timer);
  }, [visible, durationMs, p.message]);

  if (!visible) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        left: space.lg,
        right: space.lg,
        // Sits above the tab bar and the gesture area.
        bottom: insets.bottom + size.touchMin + space.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: colors.ink,
        borderRadius: radius.sm,
        paddingLeft: space.lg,
        paddingRight: space.sm,
        minHeight: size.touchMin,
      }}
    >
      <Text variant="body" color="bg" style={{ flex: 1 }}>
        {p.message}
      </Text>
      {p.actionLabel ? (
        <Touchable
          accessibilityRole="button"
          onPress={p.onAction}
          style={{ justifyContent: 'center', paddingHorizontal: space.md }}
        >
          <Text variant="label" color="primarySoft">
            {p.actionLabel}
          </Text>
        </Touchable>
      ) : null}
    </View>
  );
}
