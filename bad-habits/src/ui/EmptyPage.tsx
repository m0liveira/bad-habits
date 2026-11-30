import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { useBottomSpace } from './useBottomSpace';

/**
 * Hosts an EmptyState on a tab screen: it fills the space under the header and above the
 * floating nav bar, so the drawing sits in the visual middle. It scrolls when the content is
 * taller than that space (large font, landscape) so nothing hides behind the nav bar.
 */
export function EmptyPage({ children }: { children: ReactNode }) {
  const bottomSpace = useBottomSpace();
  return (
    <ScrollView
      testID="empty-page"
      contentContainerStyle={{ flexGrow: 1, paddingBottom: bottomSpace }}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}
