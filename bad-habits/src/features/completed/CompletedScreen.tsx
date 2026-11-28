import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { selectArchived, selectCompleted, selectHabitState } from '@/state/selectors';
import { useAppStore } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { useBottomSpace } from '@/ui/useBottomSpace';
import { HabitIcon } from '@/ui/HabitIcon';
import { Screen } from '@/ui/Screen';
import { SectionHeader } from '@/ui/SectionHeader';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';
import { completedOnOf, journeyText } from './completedModel';

type Kind = 'finished' | 'archived';
interface Section {
  kind: Kind;
  data: string[];
}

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
            <Text variant="heading" numberOfLines={2} style={{ flex: 1 }}>
              {habit.name}
            </Text>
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

/** A quiet shelf of finished habits (open, restart) and archived ones (restore). */
export function CompletedScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const bottomSpace = useBottomSpace();
  const finished = useAppStore(selectCompleted);
  const archived = useAppStore(selectArchived);
  const sections: Section[] = [
    { kind: 'finished' as const, data: finished },
    { kind: 'archived' as const, data: archived },
  ].filter((s) => s.data.length > 0);

  return (
    <Screen>
      <SectionList<string, Section>
        sections={sections}
        keyExtractor={(id) => id}
        contentContainerStyle={{ paddingTop: space.lg, paddingBottom: bottomSpace }}
        ListHeaderComponent={<Text variant="display">{t('completed.title')}</Text>}
        ListEmptyComponent={
          <Text variant="body" color="inkMuted" style={{ paddingTop: space.lg }}>
            {t('completed.empty')}
          </Text>
        }
        renderSectionHeader={({ section }) => (
          <SectionHeader title={t(`completed.${section.kind}`)} />
        )}
        renderItem={({ item, section }) => <ShelfCard habitId={item} kind={section.kind} />}
        ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
        stickySectionHeadersEnabled={false}
        SectionSeparatorComponent={({ leadingItem, trailingSection }) =>
          leadingItem && trailingSection ? <View style={{ height: space['2xl'] }} /> : null
        }
      />
    </Screen>
  );
}
