import { useEffect, useMemo, useRef, useState } from 'react';
import { maxGoalValue } from '@/domain/constants';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Staircase, staircaseFillMs } from '@/features/detail/Staircase';
import { amountToEditText, formatAmountUnit, formatISODate, parseAmountInput } from '@/lib/format';
import { hapticSuccess } from '@/lib/feedback';
import { selectHabitState } from '@/state/selectors';
import { useAppStore, useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { useMotion } from '@/ui/motion';
import { Screen } from '@/ui/Screen';
import { ScrollFade } from '@/ui/ScrollFade';
import { SlidingText } from '@/ui/SlidingText';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { currentFinalGoal, journeySummary, suggestedNextGoal } from './momentsModel';

/** "You did it": the journey in one line, the why, and what to do next. */
export function FinishScreen(p: { habitId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const store = useStoreApi();
  const motion = useMotion();
  const { space } = useTheme();
  const insets = useSafeAreaInsets();
  const habit = useAppStore((s) => s.bundles[p.habitId]?.habit);
  const state = useAppStore((s) => (s.bundles[p.habitId] ? selectHabitState(s, p.habitId) : null));
  const currency = useAppStore((s) => s.settings.currency);
  const waiting = !!habit && habit.status === 'active' && !!state?.awaitingFinishChoice;
  // A fixed habit has no staircase; with reduced motion it does not pop either.
  const showsStaircase = state?.kind !== 'fixed' && !motion.reduced;
  // Set by the first choice so later presses and the status change do nothing more.
  const chosen = useRef(false);
  const [goalText, setGoalText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!waiting) {
      if (habit && !chosen.current) router.replace(`/habit/${p.habitId}`);
      return;
    }
    // With the staircase the buzz rides the pop, when the fill ends; else it comes at once.
    const buzz = showsStaircase
      ? setTimeout(hapticSuccess, staircaseFillMs(state?.ladder.length ?? 0, motion.enter))
      : (hapticSuccess(), null);
    const s = store.getState();
    // The finish covers every level-up before it.
    const levelUpsSeen = state?.levelUpCount ?? 0;
    s.acknowledge(p.habitId, { levelUpsSeen, finishSeen: true });
    return () => {
      if (buzz) clearTimeout(buzz);
    };
    // Runs when the choice first becomes available, not on every state change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);

  const summary = useMemo(
    () => (habit && state ? journeySummary(habit, state) : null),
    [habit, state],
  );
  if (!habit || !state || !summary) {
    return (
      <Screen>
        <Text style={{ paddingTop: space.lg }}>{t('detail.notFound')}</Text>
      </Screen>
    );
  }
  if (!waiting) return null;

  // Every amount here sits in a sentence, so a count habit names its unit each time.
  const fmt = (n: number) =>
    formatAmountUnit(n, state.measure, currency, habit.unit, t, habit.unitOne);
  const current = currentFinalGoal(state);
  const canLevelUp =
    state.kind === 'build_up' || (state.kind === 'fixed' && state.finalTotal !== null);
  const text = goalText ?? amountToEditText(suggestedNextGoal(state), state.measure);

  const once = (go: () => void) => () => {
    if (chosen.current) return;
    chosen.current = true;
    go();
  };
  const levelUp = () => {
    const value = parseAmountInput(text, state.measure);
    if (value === null || value <= current) {
      setError(t('finish.nextGoalError', { current: fmt(current) }));
      return;
    }
    if (value > maxGoalValue(state.measure, state.period)) {
      setError(t('errors.goalTooLarge'));
      return;
    }
    once(() => {
      store.getState().chooseLevelUp(p.habitId, value);
      router.replace(`/habit/${p.habitId}`);
    })();
  };
  const keepGuarding = once(() => {
    store.getState().keepGuarding(p.habitId);
    router.replace(`/habit/${p.habitId}`);
  });
  const complete = once(() => {
    store.getState().complete(p.habitId);
    router.replace('/completed');
  });

  return (
    <Screen>
      <ScrollFade bleed={space.xl}>
        <KeyboardAwareScrollView
          testID="finish-scroll"
          bottomOffset={space.xl}
          // Grows to the viewport so a short page keeps the choices at the bottom; a long one scrolls.
          contentContainerStyle={{
            flexGrow: 1,
            gap: space.xl,
            paddingTop: space.xl,
            paddingBottom: insets.bottom + space['2xl'],
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View entering={FadeIn.duration(motion.enter)} style={{ gap: space.lg }}>
            <SlidingText variant="display" accessibilityRole="header">
              {t('moments.finishTitle')}
            </SlidingText>
            <Text>
              {t('moments.journey', {
                start: fmt(summary.startTarget),
                date: formatISODate(summary.startedOn, { month: 'short', day: 'numeric' }),
                days: summary.days,
                final: fmt(summary.finalTarget),
                context: state.period,
              })}
            </Text>
            {habit.why ? <Text variant="why">{habit.why}</Text> : null}
          </Animated.View>
          {state.kind === 'fixed' ? null : (
            // Takes the free space, so the staircase sits halfway between the words and the choices.
            <Animated.View
              testID="finish-staircase"
              entering={FadeIn.duration(motion.enter)}
              style={{ flexGrow: 1, justifyContent: 'center' }}
            >
              <Staircase
                state={state}
                currency={currency}
                unit={habit.unit}
                unitOne={habit.unitOne}
                animate
                pop
              />
            </Animated.View>
          )}
          <View testID="finish-choices" style={{ gap: space.md, marginTop: 'auto' }}>
            {canLevelUp ? (
              <>
                <TextField
                  label={t('finish.nextGoal')}
                  value={text}
                  onChangeText={(v) => {
                    setGoalText(v);
                    setError(null);
                  }}
                  keyboardType="decimal-pad"
                  error={error ?? undefined}
                  helper={t('finish.nextGoalHelper', { current: fmt(current) })}
                />
                <Button label={t('finish.levelUp')} onPress={levelUp} />
              </>
            ) : null}
            {state.kind === 'cut_down' ? (
              <>
                <Text variant="caption" color="inkMuted">
                  {t('finish.keepGuardingHelper')}
                </Text>
                <Button label={t('finish.keepGuarding')} onPress={keepGuarding} />
              </>
            ) : null}
            <Button label={t('finish.complete')} tone="secondary" onPress={complete} />
          </View>
        </KeyboardAwareScrollView>
      </ScrollFade>
    </Screen>
  );
}
