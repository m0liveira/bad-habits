import type { ComponentRef, Ref } from 'react';
import { Text as RNText, type TextProps } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import type { ColorToken, TypeVariant } from '@/theme/tokens';

export function Text({
  variant = 'body',
  color = 'ink',
  numeric = false,
  style,
  ...rest
}: TextProps & {
  variant?: TypeVariant;
  color?: ColorToken;
  numeric?: boolean;
  ref?: Ref<ComponentRef<typeof RNText>>;
}) {
  const theme = useTheme();
  return (
    <RNText
      allowFontScaling
      {...rest}
      style={[
        theme.typography[variant],
        { color: theme.colors[color] },
        numeric ? { fontVariant: ['tabular-nums'] } : null,
        style,
      ]}
    />
  );
}
