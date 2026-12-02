import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionList, View } from 'react-native';
import type { Kind, Period } from '@/domain/types';
import type { LogHost } from '@/features/logging/useLogAction';
import { groupKey } from '@/state/homeGroups';
import { useAppStore, useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { EmptyPage } from '@/ui/EmptyPage';
import { EmptyState } from '@/ui/EmptyState';
import { GroupHeader } from '@/ui/GroupHeader';
import { ScrollFade } from '@/ui/ScrollFade';
import { useBottomSpace } from '@/ui/useBottomSpace';
import { HabitCard } from './HabitCard';
import { groupHomeTab } from './homeTabs';

const EMPTY_KEYS = {
  day: 'home.emptyTabTitle_day',
  week: 'home.emptyTabTitle_week',
  month: 'home.emptyTabTitle_month',
} as const;
const KIND_KEYS = {
  build_up: 'home.kindBuildUp',
  cut_down: 'home.kindCutDown',
  fixed: 'home.kindFixed',
} as const;

interface Section {
  key: string;
  kind: Kind;
  trailing?: string;
  closed: boolean;
  /** The first heading has no gap above it; every later one has `space['2xl']`, open or closed. */
  first: boolean;
  /** Empty while the group is closed. */
  data: string[];
}

/**
 * One period tab's habits under their kind headings. Home keeps every visited tab mounted and only
 * shows the current one, so switching back never rebuilds the cards.
 */
export const HomeTabList = memo(function HomeTabList(p: {
  tab: Period;
  ids: string[];
  kinds: Record<string, Kind>;
  met: Record<string, boolean>;
  host: LogHost;
  onAdd(): void;
}) {
  const { tab, ids, kinds, met, host, onAdd } = p;
  const { t } = useTranslation();
  const store = useStoreApi();
  const { space } = useTheme();
  const bottomSpace = useBottomSpace();
  const closedGroups = useAppStore((s) => s.closedGroups);
  const sections = useMemo<Section[]>(
    () =>
      groupHomeTab(ids, kinds, met).map(({ kind, ids: data }, index) => {
        const closed = closedGroups.includes(groupKey(tab, kind));
        // Cut-down habits are never met, so their heading has no count; closed, it says how many.
        const trailing =
          kind === 'cut_down'
            ? closed
              ? t('home.kindCount', { count: data.length })
              : undefined
            : t('home.kindDone', { done: data.filter((id) => met[id]).length, total: data.length });
        // Keyed by tab and kind, so a tab switch never reuses another group's header.
        return {
          key: groupKey(tab, kind),
          kind,
          trailing,
          closed,
          first: index === 0,
          data: closed ? [] : data,
        };
      }),
    [ids, tab, kinds, met, closedGroups, t],
  );

  if (sections.length === 0) {
    return (
      <EmptyPage>
        <EmptyState
          illustration="journal"
          title={t(EMPTY_KEYS[tab])}
          body={t('home.emptyTabBody')}
          action={<Button label={t('home.addHabit')} onPress={onAdd} />}
        />
      </EmptyPage>
    );
  }
  return (
    <ScrollFade bleed={space.xl} testID="home-header-fade">
      <SectionList
        sections={sections}
        keyExtractor={(id) => id}
        renderSectionHeader={({ section }) => (
          <View
            testID={`group-${groupKey(tab, section.kind)}`}
            style={{ marginTop: section.first ? 0 : space['2xl'] }}
          >
            <GroupHeader
              title={t(KIND_KEYS[section.kind])}
              trailing={section.trailing}
              closed={section.closed}
              onToggle={() => store.getState().toggleGroup(groupKey(tab, section.kind))}
            />
          </View>
        )}
        renderItem={({ item }) => <HabitCard habitId={item} host={host} />}
        ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingTop: space.xl, paddingBottom: bottomSpace }}
        showsVerticalScrollIndicator={false}
      />
    </ScrollFade>
  );
});
