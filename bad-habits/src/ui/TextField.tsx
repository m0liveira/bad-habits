import type { ComponentType } from 'react';
import { TextInput, type TextInputProps } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Field } from './Field';

/**
 * Labelled text input; the label stays visible, never placeholder-only. An error is also the
 * input's accessibility hint, so TalkBack reads it with the field.
 */
export function TextField({
  label,
  error,
  helper,
  required,
  style,
  input: Input = TextInput,
  ...rest
}: TextInputProps & {
  label: string;
  error?: string;
  helper?: string;
  required?: boolean;
  /** Swap the input, e.g. a sheet-aware one so the keyboard pushes the sheet. */
  input?: ComponentType<TextInputProps>;
}) {
  const { colors, radius, size, space, typography } = useTheme();
  return (
    <Field label={label} error={error} helper={helper} required={required}>
      <Input
        accessibilityLabel={label}
        allowFontScaling
        placeholderTextColor={colors.inkMuted}
        {...rest}
        accessibilityHint={error ?? rest.accessibilityHint}
        style={[
          typography.body,
          {
            color: colors.ink,
            backgroundColor: colors.surface,
            borderColor: error ? colors.error : colors.border,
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
