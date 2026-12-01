import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionList, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import type { Kind, Period } from '@/domain/types';
import { selectHabitState, selectHomeSections } from '@/state/selectors';
import { AmountSheet } from '@/features/logging/AmountSheet';
import { LevelUpSheet, usePendingLevelUpId } from '@/features/moments/LevelUpSheet';
import {
  deletedEntries,
  restorable,
  restoreEntries,
  type DeletedEntry,
} from '@/features/logging/restoreEntries';
import { recordLog, type LogHost } from '@/features/logging/useLogAction';
import { formatISODate } from '@/lib/format';
import { useScreenFocused } from '@/lib/useScreenFocused';
import { groupKey } from '@/state/homeGroups';
import { useAppStore, useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { EmptyPage } from '@/ui/EmptyPage';
import { EmptyState } from '@/ui/EmptyState';
import { GroupHeader } from '@/ui/GroupHeader';
import { useBottomSpace } from '@/ui/useBottomSpace';
import { Screen } from '@/ui/Screen';
import { ScrollFade } from '@/ui/ScrollFade';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { SlidingText } from '@/ui/SlidingText';
import { Snackbar } from '@/ui/Snackbar';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';
import { HabitCard } from './HabitCard';
import { isDone } from './homeModel';
import { groupHomeTab, tabCount } from './homeTabs';

const PERIODS: Period[] = ['day', 'week', 'month'];
const TAB_KEYS = {
  day: 'home.tabDaily',
  week: 'home.tabWeekly',
  month: 'home.tabMonthly',
} as const;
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

/** "My habits": a fixed header with period tabs over the tab's habits under kind headings. */
export function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const store = useStoreApi();
  const { colors, size, space, radius } = useTheme();
  const bottomSpace = useBottomSpace();
  const ids = useAppStore(selectHomeSections);
  const bundles = useAppStore((s) => s.bundles);
  const today = useAppStore((s) => s.today);
  const currency = useAppStore((s) => s.settings.currency);
  const closedGroups = useAppStore((s) => s.closedGroups);
  const [tab, setTab] = useState<Period>('day');
  // The one snackbar: a plain notice, or deleted entries that Undo can restore.
  const [notice, setNotice] = useState<
    { id: number; message: string } | { id: number; deleted: DeletedEntry[] } | null
  >(null);
  const [amountFor, setAmountFor] = useState<string | null>(null);
  const noticeSeq = useRef(0);

  const showNotice = useCallback((message: string) => {
    setNotice({ id: ++noticeSeq.current, message });
  }, []);
  const host = useMemo<LogHost>(
    () => ({
      onNotice: showNotice,
      openAmount: setAmountFor,
      onDeleted: (entries) =>
        setNotice({ id: ++noticeSeq.current, deleted: deletedEntries(store, entries) }),
    }),
    [showNotice, store],
  );
  const deleted = notice && 'deleted' in notice ? notice.deleted : null;
  // What Undo can no longer put back is let go of for good, so it never returns with a later change.
  if (notice && deleted) {
    const left = restorable(bundles, deleted);
    if (left.length === 0) setNotice(null);
    else if (left.length < deleted.length) setNotice({ id: notice.id, deleted: left });
  }

  const allIds = useMemo(() => PERIODS.flatMap((x) => ids[x]), [ids]);
  const { kinds, met } = useMemo(
    () => {
      const kinds: Record<string, Kind> = {};
      const met: Record<string, boolean> = {};
      for (const id of allIds) {
        const state = selectHabitState(store.getState(), id);
        kinds[id] = state.kind;
        met[id] = isDone(state);
      }
      return { kinds, met };
    },
    // `bundles` and `today` are the inputs of every habit state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allIds, bundles, today, store],
  );
  const tabs = useMemo(
    () =>
      PERIODS.map((period) => ({
        value: period,
        label: t(TAB_KEYS[period]),
        count: tabCount(ids[period], kinds, met),
      })),
    [ids, kinds, met, t],
  );
  const sections = useMemo<Section[]>(
    () =>
      groupHomeTab(ids[tab], kinds, met).map(({ kind, ids: data }, index) => {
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

  const levelUpId = usePendingLevelUpId(allIds);
  const focused = useScreenFocused();
  // At most one level-up sheet per visit to Home; the next waits for the next focus.
  const [levelUpShown, setLevelUpShown] = useState(false);
  const [wasFocused, setWasFocused] = useState(focused);
  if (wasFocused !== focused) {
    setWasFocused(focused);
    if (focused) setLevelUpShown(false);
  }
  const amountMeasure = amountFor ? bundles[amountFor]?.habit.measure : undefined;
  const addHabit = () => router.push('/habit/new');
  const noHabits = allIds.length === 0;

  return (
    <Screen>
      <View style={{ paddingTop: space.lg, gap: space.lg }} testID="home-header">
        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <SlidingText variant="display">{t('home.title')}</SlidingText>
            <Text variant="caption" color="inkMuted">
              {formatISODate(today, { weekday: 'long', month: 'short', day: 'numeric' })}
            </Text>
          </View>
          <Touchable
            accessibilityRole="button"
            accessibilityLabel={t('home.addHabit')}
            onPress={addHabit}
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.md,
              backgroundColor: colors.primarySoft,
            }}
          >
            <Plus size={size.icon} strokeWidth={1.75} color={colors.primary} />
          </Touchable>
        </View>
        {noHabits ? null : (
          <SegmentedTabs<Period>
            tabs={tabs}
            value={tab}
            onChange={setTab}
            accessibilityLabel={t('home.tabsLabel')}
          />
        )}
      </View>
      <View style={styles.fill}>
        {noHabits ? (
          <EmptyPage>
            <EmptyState
              illustration="journal"
              title={t('home.emptyTitle')}
              body={t('home.emptyBody')}
              action={<Button label={t('home.addFirst')} onPress={addHabit} />}
            />
          </EmptyPage>
        ) : sections.length === 0 ? (
          <EmptyPage>
            <EmptyState
              illustration="journal"
              title={t(EMPTY_KEYS[tab])}
              body={t('home.emptyTabBody')}
              action={<Button label={t('home.addHabit')} onPress={addHabit} />}
            />
          </EmptyPage>
        ) : (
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
              contentContainerStyle={{
                paddingTop: space.xl,
                paddingBottom: bottomSpace,
              }}
              showsVerticalScrollIndicator={false}
            />
          </ScrollFade>
        )}
      </View>
      <AmountSheet
        open={amountFor !== null && amountMeasure !== undefined}
        measure={amountMeasure ?? 'count'}
        currency={currency}
        onSubmit={(value) => {
          if (amountFor) {
            const message = recordLog(store, amountFor, value, t);
            if (message) showNotice(message);
          }
          setAmountFor(null);
        }}
        onClose={() => setAmountFor(null)}
      />
      <LevelUpSheet
        habitId={amountFor !== null || levelUpShown ? null : levelUpId}
        onAcknowledged={() => setLevelUpShown(true)}
      />
      <Snackbar
        aboveNavBar
        key={notice?.id}
        message={
          deleted
            ? t('day.entriesDeleted', { count: deleted.length })
            : notice && 'message' in notice
              ? notice.message
              : ''
        }
        actionLabel={deleted ? t('day.undo') : undefined}
        onAction={() => {
          if (deleted) restoreEntries(store, deleted);
          setNotice(null);
        }}
        visible={notice !== null}
        onHide={() => setNotice(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
