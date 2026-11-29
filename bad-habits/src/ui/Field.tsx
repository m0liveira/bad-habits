import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

/** A visible label above the control, with helper and error text below. Errors are kind, not alarming. */
export function Field(p: {
  label: string;
  error?: string;
  helper?: string;
  /** Adds a small error-coloured mark after the label; TalkBack reads ", required". */
  required?: boolean;
  children: ReactNode;
}) {
  const { space } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={{ gap: space.xs }}>
      <Text
        variant="label"
        color="ink"
        accessibilityLabel={p.required ? `${p.label}, ${t('common.required')}` : undefined}
      >
        {p.label}
        {p.required ? ' ' : null}
        {p.required ? (
          <Text variant="label" color="error">
            {'•'}
          </Text>
        ) : null}
      </Text>
      {p.children}
      {p.error ? (
        <Text variant="caption" color="error" accessibilityLiveRegion="polite">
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
