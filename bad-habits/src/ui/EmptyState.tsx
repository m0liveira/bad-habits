import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { EmptyJournal } from './illustrations/EmptyJournal';
import { EmptyShelf } from './illustrations/EmptyShelf';
import { Text } from './Text';

/** A calm "nothing here" block: drawing, title, optional body and action. */
export function EmptyState(p: {
  illustration: 'journal' | 'shelf';
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  const { space } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: space.md, padding: space.xl }}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {p.illustration === 'journal' ? <EmptyJournal /> : <EmptyShelf />}
      </View>
      <Text variant="heading" style={{ textAlign: 'center' }}>
        {p.title}
      </Text>
      {p.body ? (
        <Text color="inkMuted" style={{ textAlign: 'center' }}>
          {p.body}
        </Text>
      ) : null}
      {p.action}
    </View>
  );
}
