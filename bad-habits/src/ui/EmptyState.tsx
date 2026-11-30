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
    // flexGrow (not flex: 1): flex: 1 has a zero basis, which collapses to no height inside a
    // scroll content such as the dev gallery; flexGrow fills a page that is taller than it.
    <View
      testID="empty-state"
      style={{
        flexGrow: 1,
        justifyContent: 'center',
        alignItems: 'center',
        gap: space.md,
        padding: space.xl,
      }}
    >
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
