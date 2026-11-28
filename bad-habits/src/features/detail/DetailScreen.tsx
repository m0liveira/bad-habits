import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { revisionInEffect } from '@/domain/engine';
import type { ISODate, LogEntry } from '@/domain/types';
import { useLogAction } from '@/features/logging/useLogAction';
import { LevelUpSheet } from '@/features/moments/LevelUpSheet';
import { toCardModel } from '@/features/home/homeModel';
import { selectHabitState } from '@/state/selectors';
import { useAppStore, useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { HabitIcon } from '@/ui/HabitIcon';
import { Screen } from '@/ui/Screen';
import { SectionHeader } from '@/ui/SectionHeader';
import { Snackbar } from '@/ui/Snackbar';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';
import { Calendar } from './Calendar';
import { DaySheet } from './DaySheet';
import { Journey } from './Journey';
import { missNote } from './missNote';
import { NextLevelMeter } from './NextLevelMeter';
import { PeriodBox } from './PeriodBox';
import { StreakRow } from './StreakRow';

let deleteSeq = 0;

/**
 * The habit's story: why, journey, next level, this period, calendar and streaks.
 * `openAmount` starts with the amount entry open (a tap on a reminder without a one-tap action).
 */
export function DetailScreen(p: { habitId: string; readOnly?: boolean; openAmount?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, radius, size, space } = useTheme();
  const habit = useAppStore((s) => s.bundles[p.habitId]?.habit);
  const logs = useAppStore((s) => s.bundles[p.habitId]?.logs);
  const revisions = useAppStore((s) => s.bundles[p.habitId]?.revisions);
  const state = useAppStore((s) => (s.bundles[p.habitId] ? selectHabitState(s, p.habitId) : null));
  const today = useAppStore((s) => s.today);
  const currency = useAppStore((s) => s.settings.currency);
  const { quickLog, sheet } = useLogAction(p.habitId, undefined, {
    amountOpenInitially: p.openAmount === true && !p.readOnly,
  });
  const store = useStoreApi();
  const [selectedDay, setSelectedDay] = useState<ISODate | null>(null);
  // Lives here, not in the sheet, so Undo survives the sheet closing.
  const [deleted, setDeleted] = useState<{ id: number; entries: LogEntry[] } | null>(null);
  const model = useMemo(
    () =>
      habit && state?.current && revisions
        ? toCardModel(habit, state, revisionInEffect(revisions, today), t, currency)
        : null,
    [habit, state, revisions, today, t, currency],
  );

  const back = (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={t('detail.back')}
      onPress={() => router.back()}
      style={{ alignItems: 'center', justifyContent: 'center' }}
    >
      <ArrowLeft size={size.icon} strokeWidth={1.75} color={colors.ink} />
    </Touchable>
  );
  if (!habit || !state || !logs) {
    return (
      <Screen>
        {back}
        <Text style={{ paddingTop: space.lg }}>{t('detail.notFound')}</Text>
      </Screen>
    );
  }

  const note = missNote(state, today, t, currency);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{
          gap: space['2xl'],
          paddingTop: space.sm,
          paddingBottom: space['2xl'],
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          {back}
          <HabitIcon icon={habit.icon} />
          <Text variant="title" numberOfLines={2} accessibilityRole="header" style={{ flex: 1 }}>
            {habit.name}
          </Text>
          {p.readOnly ? null : (
            <Touchable
              accessibilityRole="button"
              accessibilityLabel={t('detail.edit')}
              onPress={() => router.push(`/habit/${habit.id}/edit`)}
              style={{ alignItems: 'center', justifyContent: 'center' }}
            >
              <Text color="primary" variant="label">
                {t('detail.edit')}
              </Text>
            </Touchable>
          )}
        </View>
        {habit.why || habit.identity ? (
          <View style={{ gap: space.xs }}>
            {habit.why ? <Text variant="why">{habit.why}</Text> : null}
            {habit.identity ? <Text color="inkMuted">{habit.identity}</Text> : null}
          </View>
        ) : null}
        <Journey habit={habit} state={state} currency={currency} />
        {state.kind === 'fixed' ? null : <NextLevelMeter state={state} />}
        {note ? (
          <View
            style={{
              gap: space.xs,
              padding: space.lg,
              borderRadius: radius.md,
              backgroundColor: colors.surfaceSunken,
            }}
          >
            <Text>{note}</Text>
            {habit.why ? <Text variant="why">{habit.why}</Text> : null}
          </View>
        ) : null}
        {model ? (
          <PeriodBox
            model={model}
            period={state.period}
            onLog={p.readOnly ? undefined : quickLog}
          />
        ) : null}
        <View>
          <SectionHeader title={t('detail.history')} />
          <Calendar
            habit={habit}
            state={state}
            logs={logs}
            today={today}
            selected={selectedDay}
            onDayPress={setSelectedDay}
          />
        </View>
        <StreakRow period={state.period} current={state.streak.current} best={state.streak.best} />
      </ScrollView>
      {p.readOnly ? null : (
        <>
          {sheet}
          <LevelUpSheet habitId={p.habitId} />
          <DaySheet
            habitId={p.habitId}
            date={selectedDay}
            onClose={() => setSelectedDay(null)}
            onDeleted={(entries) =>
              setDeleted((d) => ({ id: ++deleteSeq, entries: [...(d?.entries ?? []), ...entries] }))
            }
          />
          <Snackbar
            key={deleted?.id}
            message={t('day.entriesDeleted', { count: deleted?.entries.length ?? 1 })}
            actionLabel={t('day.undo')}
            visible={deleted !== null}
            onAction={() => {
              deleted?.entries.forEach((e) => store.getState().restoreLog(e));
              setDeleted(null);
            }}
            onHide={() => setDeleted(null)}
          />
        </>
      )}
    </Screen>
  );
}
