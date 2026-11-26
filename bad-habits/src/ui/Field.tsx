import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

/** A visible label above the control, with helper and error text below. Errors are kind, not alarming. */
export function Field(p: { label: string; error?: string; helper?: string; children: ReactNode }) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label" color="ink">
        {p.label}
      </Text>
      {p.children}
      {p.error ? (
        <Text variant="caption" color="behindText" accessibilityLiveRegion="polite">
          {p.error}
        </Text>
      ) : p.helper ? (
        <Text variant="caption" color="inkMuted">
          {p.helper}
        </Text>
      ) : null}
    </View>
  );
}
