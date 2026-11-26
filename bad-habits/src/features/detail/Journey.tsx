import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { periodsLeft, type HabitState } from '@/domain/engine';
import type { Habit } from '@/domain/types';
import { formatISO } from '@/features/home/homeModel';
import { formatAmount } from '@/lib/format';
import type { AppSettings } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { ProgressBar } from '@/ui/ProgressBar';
import { Text } from '@/ui/Text';
import { Staircase } from './Staircase';
import { useStreakText } from './StreakRow';

const LEFT_KEYS = {
  day: 'detail.leftDay',
  week: 'detail.leftWeek',
  month: 'detail.leftMonth',
} as const;

/**
 * Where the habit has got to. Levelled habits show the staircase and "Started Nov 5 · level 2 of 5".
 * Fixed habits show overall progress toward the final total, or the streak when endless.
 */
export function Journey(p: { habit: Habit; state: HabitState; currency: AppSettings['currency'] }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const streakText = useStreakText(p.state.period);
  const { state, currency } = p;
  const started = formatISO(state.startedOn, { month: 'short', day: 'numeric' });
  if (state.kind !== 'fixed') {
    return (
      <View style={{ gap: space.md }}>
        <Staircase state={state} currency={currency} />
        <Text variant="caption" color="inkMuted" numeric>
          {t('detail.started', {
            date: started,
            level: state.levelIndex + 1,
            total: state.ladder.length,
          })}
        </Text>
      </View>
    );
  }
  const fmt = (n: number) => formatAmount(n, state.measure, currency);
  const { finalTotal } = state;
  let summary: string = t('detail.endlessStreak', { value: streakText(state.streak.current) });
  if (finalTotal !== null) {
    const left = periodsLeft(finalTotal - state.cumulativeTotal, state.currentTarget);
    const total = fmt(state.cumulativeTotal);
    summary =
      left > 0
        ? t('detail.overall', {
            total,
            goal: fmt(finalTotal),
            left: t(LEFT_KEYS[state.period], { count: left }),
          })
        : t('detail.overallDone', { total, goal: fmt(finalTotal) });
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
        {t('detail.startedOnly', { date: started })}
      </Text>
    </View>
  );
}
