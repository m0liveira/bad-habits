import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Card } from '@/ui/Card';
import { Text } from '@/ui/Text';

/**
 * One titled card: a small overline title (a header for screen readers) with its fields below.
 * The habit form and Settings group their fields with it.
 */
export function FormGroup(p: { title: string; children: ReactNode }) {
  const { space } = useTheme();
  return (
    <Card testID={`form-group-${p.title}`}>
      <View style={{ gap: space.lg }}>
        <Text variant="overline" color="inkMuted" accessibilityRole="header">
          {p.title}
        </Text>
        {p.children}
      </View>
    </Card>
  );
}
