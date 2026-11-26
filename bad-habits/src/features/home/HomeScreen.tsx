import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import type { HabitState } from '@/domain/engine';
import type { Period } from '@/domain/types';
import { selectHabitState, selectHomeSections } from '@/state/selectors';
import { useAppStore } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { SectionHeader } from '@/ui/SectionHeader';
import { Snackbar } from '@/ui/Snackbar';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';
import { HabitCard } from './HabitCard';
import { formatISO, sectionTrailing } from './homeModel';

const PERIODS: Period[] = ['day', 'week', 'month'];
const TITLE_KEYS = {
  day: 'home.sectionToday',
  week: 'home.sectionWeek',
  month: 'home.sectionMonth',
} as const;

interface Section {
  period: Period;
  trailing?: string;
  data: string[];
}

/** "My habits": active habits grouped by period, each with a quick-log button. */
export function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, size, space, radius } = useTheme();
  const app = useAppStore((s) => s);
  const ids = selectHomeSections(app);
  const [notice, setNotice] = useState<string | null>(null);
  const onNotice = useCallback((message: string) => setNotice(message), []);

  const sections = useMemo<Section[]>(
    () =>
      PERIODS.filter((period) => ids[period].length > 0).map((period) => {
        const states: HabitState[] = ids[period].map((id) => selectHabitState(app, id));
        return { period, trailing: sectionTrailing(period, states, t), data: ids[period] };
      }),
    [ids, app, t],
  );
  const addHabit = () => router.push('/habit/new');

  return (
    <Screen>
      <View
        style={{ flexDirection: 'row', alignItems: 'flex-start', paddingTop: space.lg }}
        testID="home-header"
      >
        <View style={{ flex: 1 }}>
          <Text variant="display">{t('home.title')}</Text>
          <Text variant="caption" color="inkMuted">
            {formatISO(app.today, { weekday: 'long', month: 'short', day: 'numeric' })}
          </Text>
        </View>
        <Touchable
          accessibilityRole="button"
          accessibilityLabel={t('home.addHabit')}
          onPress={addHabit}
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.pill,
            backgroundColor: colors.primarySoft,
          }}
        >
          <Plus size={size.icon} strokeWidth={1.75} color={colors.primary} />
        </Touchable>
      </View>
      {sections.length === 0 ? (
        <View style={{ gap: space.md, paddingTop: space['2xl'] }}>
          <Text variant="heading">{t('home.emptyTitle')}</Text>
          <Text color="inkMuted">{t('home.emptyBody')}</Text>
          <Button label={t('home.addFirst')} onPress={addHabit} />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(id) => id}
          renderSectionHeader={({ section }) => (
            <SectionHeader title={t(TITLE_KEYS[section.period])} trailing={section.trailing} />
          )}
          renderItem={({ item }) => <HabitCard habitId={item} onNotice={onNotice} />}
          ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingBottom: space['2xl'] }}
          showsVerticalScrollIndicator={false}
        />
      )}
      <Snackbar message={notice ?? ''} visible={notice !== null} onHide={() => setNotice(null)} />
    </Screen>
  );
}
