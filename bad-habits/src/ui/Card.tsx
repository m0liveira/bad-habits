import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Touchable } from './Touchable';

/** Flat surface with a hairline border. Pressable when `onPress` is given. */
export function Card(p: {
  children: ReactNode;
  onPress?(): void;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const { colors, radius, space } = useTheme();
  const style = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.lg,
    overflow: 'hidden' as const,
  };
  if (!p.onPress) {
    return (
      <View style={style} testID={p.testID} accessibilityLabel={p.accessibilityLabel}>
        {p.children}
      </View>
    );
  }
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={p.accessibilityLabel}
      onPress={p.onPress}
      testID={p.testID}
      style={style}
    >
      {p.children}
    </Touchable>
  );
}
