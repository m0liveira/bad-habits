import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import type { HabitState } from '@/domain/engine';
import type { Period } from '@/domain/types';
import { selectHabitState, selectHomeSections } from '@/state/selectors';
import { AmountSheet } from '@/features/logging/AmountSheet';
import { LevelUpSheet, usePendingLevelUpId } from '@/features/moments/LevelUpSheet';
import { recordLog, type LogHost } from '@/features/logging/useLogAction';
import { formatISODate } from '@/lib/format';
import { useScreenFocused } from '@/lib/useScreenFocused';
import { useAppStore, useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { useBottomSpace } from '@/ui/useBottomSpace';
import { Screen } from '@/ui/Screen';
import { SectionHeader } from '@/ui/SectionHeader';
import { Snackbar } from '@/ui/Snackbar';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';
import { HabitCard } from './HabitCard';
import { sectionTrailing } from './homeModel';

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
  const store = useStoreApi();
  const { colors, size, space, radius } = useTheme();
  const bottomSpace = useBottomSpace();
  const ids = useAppStore(selectHomeSections);
  const bundles = useAppStore((s) => s.bundles);
  const today = useAppStore((s) => s.today);
  const currency = useAppStore((s) => s.settings.currency);
  const [notice, setNotice] = useState<{ id: number; message: string } | null>(null);
  const [amountFor, setAmountFor] = useState<string | null>(null);
  const noticeSeq = useRef(0);

  const showNotice = useCallback((message: string) => {
    setNotice({ id: ++noticeSeq.current, message });
  }, []);
  const host = useMemo<LogHost>(
    () => ({ onNotice: showNotice, openAmount: setAmountFor }),
    [showNotice],
  );

  const sections = useMemo<Section[]>(
    () =>
      PERIODS.filter((period) => ids[period].length > 0).map((period) => {
        const states: HabitState[] = ids[period].map((id) =>
          selectHabitState(store.getState(), id),
        );
        return { period, trailing: sectionTrailing(period, states, t), data: ids[period] };
      }),
    // `bundles` and `today` are the inputs of every habit state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids, bundles, today, store, t],
  );
  const levelUpId = usePendingLevelUpId(useMemo(() => PERIODS.flatMap((x) => ids[x]), [ids]));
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

  return (
    <Screen>
      <View
        style={{ flexDirection: 'row', alignItems: 'flex-start', paddingTop: space.lg }}
        testID="home-header"
      >
        <View style={{ flex: 1 }}>
          <Text variant="display">{t('home.title')}</Text>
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
          renderItem={({ item }) => <HabitCard habitId={item} host={host} />}
          ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
          stickySectionHeadersEnabled={false}
          SectionSeparatorComponent={({ leadingItem, trailingSection }) =>
            leadingItem && trailingSection ? <View style={{ height: space['2xl'] }} /> : null
          }
          contentContainerStyle={{ paddingBottom: bottomSpace }}
          showsVerticalScrollIndicator={false}
        />
      )}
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
        key={notice?.id}
        message={notice?.message ?? ''}
        visible={notice !== null}
        onHide={() => setNotice(null)}
      />
    </Screen>
  );
}
