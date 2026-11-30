import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { selectArchived, selectCompleted, selectHabitState } from '@/state/selectors';
import { useAppStore } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyPage } from '@/ui/EmptyPage';
import { EmptyState } from '@/ui/EmptyState';
import { useBottomSpace } from '@/ui/useBottomSpace';
import { HabitIcon } from '@/ui/HabitIcon';
import { Screen } from '@/ui/Screen';
import { ScrollFade } from '@/ui/ScrollFade';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { SlidingText } from '@/ui/SlidingText';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';
import { completedOnOf, journeyText } from './completedModel';

type Kind = 'finished' | 'archived';
/** One shelf card. Renders nothing if the habit was just deleted. */
const ShelfCard = memo(function ShelfCard(p: { habitId: string; kind: Kind }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const habit = useAppStore((s) => s.bundles[p.habitId]?.habit);
  const state = useAppStore((s) => (s.bundles[p.habitId] ? selectHabitState(s, p.habitId) : null));
  const decisions = useAppStore((s) => s.bundles[p.habitId]?.decisions);
  const currency = useAppStore((s) => s.settings.currency);
  const restore = useAppStore((s) => s.restore);
  if (!habit || !state) return null;

  const finished = p.kind === 'finished';
  return (
    <Card testID={`completed-card-${habit.id}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Touchable
          accessibilityRole="button"
          accessibilityLabel={habit.name}
          onPress={() => router.push(`/habit/${habit.id}`)}
          style={{ flex: 1, gap: space.xs, justifyContent: 'center' }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <HabitIcon icon={habit.icon} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <SlidingText variant="heading">{habit.name}</SlidingText>
            </View>
          </View>
          {finished ? (
            <Text variant="caption" color="inkMuted" numeric>
              {journeyText(habit, state, currency, t, completedOnOf(decisions ?? []))}
            </Text>
          ) : null}
          {finished && habit.why ? <Text variant="why">{habit.why}</Text> : null}
        </Touchable>
        <Button
          tone="secondary"
          label={t(finished ? 'completed.restart' : 'completed.restore')}
          onPress={() =>
            finished
              ? router.push({ pathname: '/habit/new', params: { restartFrom: habit.id } })
              : restore(habit.id)
          }
        />
      </View>
    </Card>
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
          <FlatList
            data={ids}
            keyExtractor={(id) => id}
            contentContainerStyle={{ paddingTop: space.xl, paddingBottom: bottomSpace }}
            renderItem={({ item }) => <ShelfCard habitId={item} kind={tab} />}
            ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
            showsVerticalScrollIndicator={false}
          />
        </ScrollFade>
      )}
    </Screen>
  );
}
