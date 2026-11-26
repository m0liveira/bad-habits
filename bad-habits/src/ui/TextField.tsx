import { TextInput, type TextInputProps } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Field } from './Field';

/** Labelled text input; the label stays visible, never placeholder-only. */
export function TextField({
  label,
  error,
  helper,
  style,
  ...rest
}: TextInputProps & { label: string; error?: string; helper?: string }) {
  const { colors, radius, size, space, typography } = useTheme();
  return (
    <Field label={label} error={error} helper={helper}>
      <TextInput
        accessibilityLabel={label}
        allowFontScaling
        placeholderTextColor={colors.inkMuted}
        {...rest}
        style={[
          typography.body,
          {
            color: colors.ink,
            backgroundColor: colors.surface,
            borderColor: error ? colors.behind : colors.border,
            borderWidth: 1,
            borderRadius: radius.sm,
            minHeight: size.touchMin,
            paddingHorizontal: space.md,
          },
          style,
        ]}
      />
    </Field>
  );
}
