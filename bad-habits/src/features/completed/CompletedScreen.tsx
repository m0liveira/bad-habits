import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { selectArchived, selectCompleted, selectHabitState } from '@/state/selectors';
import { yearGroupKey } from '@/state/homeGroups';
import { useAppStore, useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyPage } from '@/ui/EmptyPage';
import { EmptyState } from '@/ui/EmptyState';
import { GroupHeader } from '@/ui/GroupHeader';
import { useBottomSpace } from '@/ui/useBottomSpace';
import { HabitIcon } from '@/ui/HabitIcon';
import { Screen } from '@/ui/Screen';
import { ScrollFade } from '@/ui/ScrollFade';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { SlidingText } from '@/ui/SlidingText';
import { Text } from '@/ui/Text';
import { completedOnOf, journeyText, shelfYears, shelvedOn } from './completedModel';

type Kind = 'finished' | 'archived';
/**
 * One shelf card. The whole card is one press target that opens the habit and reads its name,
 * journey and why; the Restart/Restore button is a sibling laid over the card's first row, so the
 * button's ripple does not trigger the card's and screen readers reach both. Renders nothing if
 * the habit was just deleted.
 */
const ShelfCard = memo(function ShelfCard(p: { habitId: string; kind: Kind }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  // The button's size and row 1's height, so the overlaid button is centred on the row.
  const [button, setButton] = useState({ width: 0, height: 0 });
  const [rowHeight, setRowHeight] = useState(0);
  const habit = useAppStore((s) => s.bundles[p.habitId]?.habit);
  const state = useAppStore((s) => (s.bundles[p.habitId] ? selectHabitState(s, p.habitId) : null));
  const decisions = useAppStore((s) => s.bundles[p.habitId]?.decisions);
  const currency = useAppStore((s) => s.settings.currency);
  const restore = useAppStore((s) => s.restore);
  if (!habit || !state) return null;

  const finished = p.kind === 'finished';
  const journey = finished
    ? journeyText(habit, state, currency, t, completedOnOf(decisions ?? []))
    : '';
  const label = [habit.name, journey, finished ? habit.why : ''].filter(Boolean).join(', ');
  return (
    <View>
      <Card
        testID={`completed-card-${habit.id}`}
        accessibilityLabel={label}
        onPress={() => router.push(`/habit/${habit.id}`)}
      >
        <View style={{ gap: space.xs }}>
          <View
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}
            onLayout={(e) => setRowHeight(e.nativeEvent.layout.height)}
          >
            <HabitIcon icon={habit.icon} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <SlidingText variant="heading">{habit.name}</SlidingText>
            </View>
            {/* Keeps the name clear of the button laid over this row. */}
            <View style={{ width: button.width, height: button.height }} />
          </View>
          {finished ? (
            <Text variant="caption" color="inkMuted" numeric>
              {journey}
            </Text>
          ) : null}
          {finished && habit.why ? <Text variant="why">{habit.why}</Text> : null}
        </View>
      </Card>
      <View
        onLayout={(e) =>
          setButton({
            width: e.nativeEvent.layout.width,
            height: e.nativeEvent.layout.height,
          })
        }
        style={{
          position: 'absolute',
          // The card's border (1dp) and padding, then centred on row 1.
          top: 1 + space.lg + Math.max(0, (rowHeight - button.height) / 2),
          right: 1 + space.lg,
        }}
      >
        <Button
          tone="secondary"
          label={t(finished ? 'completed.restart' : 'completed.restore')}
          accessibilityLabel={t(finished ? 'completed.restartNamed' : 'completed.restoreNamed', {
            name: habit.name,
          })}
          onPress={() =>
            finished
              ? router.push({ pathname: '/habit/new', params: { restartFrom: habit.id } })
              : restore(habit.id)
          }
        />
      </View>
    </View>
  );
});

/** A quiet shelf with finished habits (open, restart) and archived ones (restore) in two tabs. */
export function CompletedScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const bottomSpace = useBottomSpace();
  const finished = useAppStore(selectCompleted);
  const archived = useAppStore(selectArchived);
  const [tab, setTab] = useState<Kind>('finished');
  const ids = tab === 'finished' ? finished : archived;
  const bundles = useAppStore((s) => s.bundles);
  const closedGroups = useAppStore((s) => s.closedGroups);
  const store = useStoreApi();
  const sections = useMemo(
    () =>
      shelfYears(
        ids.flatMap((id) => {
          const b = bundles[id];
          return b ? [{ id, on: shelvedOn(b.habit, b.decisions, tab) }] : [];
        }),
      ).map(({ year, ids: data }, index) => {
        const key = yearGroupKey(tab, year);
        const closed = closedGroups.includes(key);
        return {
          key,
          year,
          count: data.length,
          closed,
          first: index === 0,
          data: closed ? [] : data,
        };
      }),
    [ids, bundles, tab, closedGroups],
  );

  return (
    <Screen>
      <View style={{ paddingTop: space.lg, gap: space.lg }}>
        <SlidingText variant="display">{t('completed.title')}</SlidingText>
        <SegmentedTabs<Kind>
          tabs={[
            {
              value: 'finished',
              label: t('completed.tabCompleted'),
              count: String(finished.length),
            },
            {
              value: 'archived',
              label: t('completed.tabArchived'),
              count: String(archived.length),
            },
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel={t('completed.tabsLabel')}
        />
      </View>
      {ids.length === 0 ? (
        <EmptyPage>
          <EmptyState
            illustration="shelf"
            title={t(tab === 'finished' ? 'completed.emptyCompleted' : 'completed.emptyArchived')}
          />
        </EmptyPage>
      ) : (
        <ScrollFade bleed={space.xl}>
          <SectionList
            sections={sections}
            keyExtractor={(id) => id}
            renderSectionHeader={({ section }) => (
              <View
                testID={`year-${section.key}`}
                style={{ marginTop: section.first ? 0 : space['2xl'] }}
              >
                <GroupHeader
                  title={String(section.year)}
                  trailing={t('home.kindCount', { count: section.count })}
                  closed={section.closed}
                  onToggle={() => store.getState().toggleGroup(section.key)}
                />
              </View>
            )}
            renderItem={({ item }) => <ShelfCard habitId={item} kind={tab} />}
            ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
            stickySectionHeadersEnabled={false}
            contentContainerStyle={{ paddingTop: space.xl, paddingBottom: bottomSpace }}
            showsVerticalScrollIndicator={false}
          />
        </ScrollFade>
      )}
    </Screen>
  );
}
