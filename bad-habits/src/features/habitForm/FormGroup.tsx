import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Card } from '@/ui/Card';
import { Text } from '@/ui/Text';

/** One card of the form, with a small overline title and its fields below. */
export function FormGroup(p: { title: string; children: ReactNode }) {
  const { space } = useTheme();
  return (
    <Card>
      <View style={{ gap: space.lg }}>
        <Text variant="overline" color="inkMuted" accessibilityRole="header">
          {p.title}
        </Text>
        {p.children}
      </View>
    </Card>
  );
}
