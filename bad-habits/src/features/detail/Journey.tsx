import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { periodsLeft, type HabitState } from '@/domain/engine';
import type { Habit } from '@/domain/types';
import { formatAmount, formatAmountUnit, formatISODate } from '@/lib/format';
import type { AppSettings } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { ProgressBar } from '@/ui/ProgressBar';
import { SectionHeader } from '@/ui/SectionHeader';
import { Text } from '@/ui/Text';
import { Staircase } from './Staircase';
import { useStreakText } from './StreakRow';

const LEFT_KEYS = {
  day: 'detail.leftDay',
  week: 'detail.leftWeek',
  month: 'detail.leftMonth',
} as const;

/**
 * Where the habit has got to. Levelled habits show "Started Nov 5" and "Level 2 / 5" over the staircase.
 * Fixed habits show overall progress toward the final total, or the streak when endless.
 */
export function Journey(p: { habit: Habit; state: HabitState; currency: AppSettings['currency'] }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const streakText = useStreakText(p.state.period);
  const { state, currency } = p;
  const started = formatISODate(state.startedOn, { month: 'short', day: 'numeric' });
  if (state.kind !== 'fixed') {
    return (
      <View>
        <SectionHeader
          title={t('detail.startedOn', { date: started })}
          trailing={t('detail.levelOf', {
            level: state.levelIndex + 1,
            total: state.ladder.length,
          })}
        />
        <Staircase
          state={state}
          currency={currency}
          unit={p.habit.unit}
          unitOne={p.habit.unitOne}
        />
      </View>
    );
  }
  const fmt = (n: number) => formatAmount(n, state.measure, currency);
  // "120 of 300 pages": a count's unit is said once, after the goal.
  const goal = (n: number) =>
    formatAmountUnit(n, state.measure, currency, p.habit.unit, t, p.habit.unitOne);
  const { finalTotal } = state;
  let summary: string = t('detail.streak', { value: streakText(state.streak.current) });
  if (finalTotal !== null) {
    const left = periodsLeft(finalTotal - state.cumulativeTotal, state.currentTarget);
    const total = fmt(state.cumulativeTotal);
    summary =
      left > 0
        ? t('detail.overall', {
            total,
            goal: goal(finalTotal),
            left: t(LEFT_KEYS[state.period], { count: left }),
          })
        : t('detail.overallDone', { total, goal: goal(finalTotal) });
  }
  return (
    <View style={{ gap: space.sm }}>
      {finalTotal !== null ? (
        <ProgressBar
          value={state.cumulativeTotal}
          max={finalTotal}
          tone="onPace"
          accessibilityLabel={summary}
        />
      ) : null}
      <Text variant="label" numeric>
        {summary}
      </Text>
      <Text variant="caption" color="inkMuted">
        {t('detail.startedOn', { date: started })}
      </Text>
    </View>
  );
}
