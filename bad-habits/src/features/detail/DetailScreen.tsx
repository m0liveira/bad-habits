import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { MAX_LOG_VALUE } from '@/domain/constants';
import { revisionInEffect } from '@/domain/engine';
import type { ISODate, LogEntry } from '@/domain/types';
import {
  deletedEntries,
  holdDeleted,
  restorable,
  restoreEntries,
  type DeletedEntry,
} from '@/features/logging/restoreEntries';
import { useLogAction } from '@/features/logging/useLogAction';
import { amountLabel, formatISODate } from '@/lib/format';
import { LevelUpSheet } from '@/features/moments/LevelUpSheet';
import { toCardModel } from '@/features/home/homeModel';
import { ShareSheet } from '@/features/share/ShareSheet';
import { selectHabitState } from '@/state/selectors';
import { useAppStore, useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { HabitIcon } from '@/ui/HabitIcon';
import { Screen } from '@/ui/Screen';
import { ScrollFade } from '@/ui/ScrollFade';
import { SectionHeader } from '@/ui/SectionHeader';
import { SlidingText } from '@/ui/SlidingText';
import { Snackbar } from '@/ui/Snackbar';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';
import { Calendar } from './Calendar';
import { DayEntryRow } from './DayEntryRow';
import { DaySheet } from './DaySheet';
import { Journey } from './Journey';
import { NextLevelMeter } from './NextLevelMeter';
import { PeriodBox } from './PeriodBox';
import { ShareCard } from './ShareCard';
import { StreakRow } from './StreakRow';
import { TotalCard } from './TotalCard';
import { totalModel } from './totalModel';

let deleteSeq = 0;

/**
 * The habit's story, top to bottom: header with why and identity, this period with its
 * entries (edit and delete in place), levels, next level, history calendar and streaks.
 * `openAmount` starts with the amount entry open (a tap on a reminder without a one-tap action).
 */
export function DetailScreen(p: { habitId: string; readOnly?: boolean; openAmount?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, size, space } = useTheme();
  const insets = useSafeAreaInsets();
  const habit = useAppStore((s) => s.bundles[p.habitId]?.habit);
  const logs = useAppStore((s) => s.bundles[p.habitId]?.logs);
  const revisions = useAppStore((s) => s.bundles[p.habitId]?.revisions);
  const state = useAppStore((s) => (s.bundles[p.habitId] ? selectHabitState(s, p.habitId) : null));
  const bundles = useAppStore((s) => s.bundles);
  const today = useAppStore((s) => s.today);
  const currency = useAppStore((s) => s.settings.currency);
  const store = useStoreApi();
  const [selectedDay, setSelectedDay] = useState<ISODate | null>(null);
  const [sharing, setSharing] = useState(false);
  // Lives here, not in the sheet, so Undo survives the sheet closing.
  const [deleted, setDeleted] = useState<{ id: number; entries: DeletedEntry[] } | null>(null);
  // What Undo can no longer put back is let go of for good, so it never returns with a later change.
  if (deleted) {
    const left = restorable(bundles, deleted.entries);
    if (left.length === 0) setDeleted(null);
    else if (left.length < deleted.entries.length) setDeleted({ ...deleted, entries: left });
  }
  const onDeleted = (entries: LogEntry[]) => {
    const next = deletedEntries(store, entries);
    setDeleted((d) => ({
      id: ++deleteSeq,
      entries: holdDeleted(d?.entries ?? [], next, habit?.measure),
    }));
  };
  const { quickLog, logCount, openAmount, sheet } = useLogAction(p.habitId, undefined, {
    amountOpenInitially: p.openAmount === true && !p.readOnly,
    onDeleted,
  });
  const model = useMemo(
    () =>
      habit && state?.current && revisions
        ? toCardModel(habit, state, revisionInEffect(revisions, today), t, currency)
        : null,
    [habit, state, revisions, today, t, currency],
  );
  const total = useMemo(
    () =>
      habit && state && revisions && logs
        ? totalModel({ habit, state, revisions, logs, currency, t, today })
        : null,
    [habit, state, revisions, logs, currency, t, today],
  );
  const range = state?.current?.range;
  const periodEntries = useMemo(
    () =>
      range && logs
        ? logs
            .filter((l) => l.date >= range.start && l.date <= range.end)
            .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
        : [],
    [logs, range],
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

  const showEntries = !p.readOnly && periodEntries.length > 0;

  return (
    <Screen>
      <ScrollFade bleed={space.xl}>
        <KeyboardAwareScrollView
          bottomOffset={space.xl}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            gap: space['2xl'],
            paddingTop: space.xl,
            paddingBottom: insets.bottom + space['2xl'],
          }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              {back}
              <HabitIcon icon={habit.icon} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <SlidingText variant="title" accessibilityRole="header">
                  {habit.name}
                </SlidingText>
              </View>
              {p.readOnly ? null : (
                <Touchable
                  accessibilityRole="button"
                  accessibilityLabel={t('detail.edit')}
                  onPress={() => router.push(`/habit/${habit.id}/edit`)}
                  style={{ alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text color="primary" variant="heading">
                    {t('detail.edit')}
                  </Text>
                </Touchable>
              )}
            </View>
            {habit.why || habit.identity ? (
              <View style={{ gap: space.xs }}>
                {habit.why ? (
                  <Text variant="why" color="inkMuted">
                    {habit.why}
                  </Text>
                ) : null}
                {habit.identity ? (
                  <Text variant="why" color="inkMuted">
                    {habit.identity}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
          {model ? (
            <PeriodBox
              model={model}
              period={state.period}
              onLog={p.readOnly ? undefined : quickLog}
              hold={
                !p.readOnly && model.canHold
                  ? {
                      max: MAX_LOG_VALUE.count,
                      onCommit: logCount,
                      onAddAmount: openAmount,
                      addAmountLabel: t('home.addAmountAction', { name: habit.name }),
                    }
                  : undefined
              }
            >
              {showEntries
                ? periodEntries.map((entry) => (
                    <DayEntryRow
                      key={entry.id}
                      entry={entry}
                      measure={habit.measure}
                      currency={currency}
                      unit={habit.unit}
                      unitOne={habit.unitOne}
                      label={amountLabel(habit.measure, currency, t)}
                      day={
                        state.period === 'day'
                          ? undefined
                          : formatISODate(entry.date, { month: 'short', day: 'numeric' })
                      }
                      onEdit={(value) => store.getState().editLog(p.habitId, entry.id, value)}
                      onDelete={() => onDeleted([store.getState().deleteLog(p.habitId, entry.id)])}
                    />
                  ))
                : null}
            </PeriodBox>
          ) : null}
          <Journey habit={habit} state={state} currency={currency} />
          {state.kind === 'fixed' ? null : (
            <NextLevelMeter
              state={state}
              today={today}
              currency={currency}
              unit={habit.unit}
              unitOne={habit.unitOne}
            />
          )}
          {total ? <TotalCard model={total} /> : null}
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
          <StreakRow
            period={state.period}
            current={state.streak.current}
            best={state.streak.best}
          />
          {/* A finished habit is worth passing on; an archived one was set aside. */}
          {habit.status === 'archived' ? null : <ShareCard onPress={() => setSharing(true)} />}
        </KeyboardAwareScrollView>
      </ScrollFade>
      {habit.status === 'archived' ? null : (
        <ShareSheet habitId={p.habitId} open={sharing} onClose={() => setSharing(false)} />
      )}
      {p.readOnly ? null : (
        <>
          {sheet}
          <LevelUpSheet habitId={p.habitId} />
          <DaySheet
            habitId={p.habitId}
            date={selectedDay}
            onClose={() => setSelectedDay(null)}
            onDeleted={onDeleted}
          />
          <Snackbar
            key={deleted?.id}
            message={t('day.entriesDeleted', { count: deleted?.entries.length ?? 1 })}
            actionLabel={t('day.undo')}
            visible={deleted !== null}
            onAction={() => {
              if (deleted) restoreEntries(store, deleted.entries);
              setDeleted(null);
            }}
            onHide={() => setDeleted(null)}
          />
        </>
      )}
    </Screen>
  );
}
