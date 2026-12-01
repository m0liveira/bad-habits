import { StyleSheet } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';
import { Touchable } from './Touchable';

/** Text button. `danger` is for destructive actions only. */
export function Button(p: {
  label: string;
  /** What a screen reader says when it must differ from the visible `label`. */
  accessibilityLabel?: string;
  onPress(): void;
  tone?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  testID?: string;
}) {
  const { colors, radius, space } = useTheme();
  const tone = p.tone ?? 'primary';
  const bg = { primary: colors.primary, secondary: 'transparent', danger: colors.danger }[tone];
  const fg = tone === 'secondary' ? 'primary' : 'onPrimary';
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={p.accessibilityLabel ?? p.label}
      accessibilityState={{ disabled: !!p.disabled }}
      disabled={p.disabled}
      onPress={p.onPress}
      testID={p.testID}
      style={[
        styles.base,
        {
          backgroundColor: bg,
          borderRadius: radius.sm,
          paddingHorizontal: space.xl,
          opacity: p.disabled ? 0.5 : 1,
        },
        tone === 'secondary' && { borderWidth: 1, borderColor: colors.border },
      ]}
    >
      <Text variant="label" color={fg}>
        {p.label}
      </Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({ base: { alignItems: 'center', justifyContent: 'center' } });
