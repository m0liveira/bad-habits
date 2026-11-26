import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { HabitState } from '@/domain/engine';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';

const DOTS_PER_ROW = 14;
const UNIT_KEYS = {
  day: 'detail.meterDay',
  week: 'detail.meterWeek',
  month: 'detail.meterMonth',
} as const;

/** One dot per good period needed (wrapping after 14): filled `primary`, empty a `track` ring. */
export function NextLevelMeter(p: { state: HabitState }) {
  const { t } = useTranslation();
  const { colors, radius, space } = useTheme();
  const { counter, counterGoal, consecutiveMisses, period, ladder, levelIndex } = p.state;
  const label = t('detail.meter', {
    count: counter,
    goal: counterGoal,
    unit: t(UNIT_KEYS[period]),
    next: t(levelIndex >= ladder.length - 1 ? 'detail.nextFinish' : 'detail.nextLevel'),
  });
  // After a reset the screen's kind note carries the fresh-start copy, so it is not repeated here.
  const caption =
    consecutiveMisses === 0
      ? t('detail.missAllowed')
      : consecutiveMisses === 1
        ? t('detail.missUsed', { context: period === 'day' ? undefined : period })
        : null;
  const rows: number[][] = [];
  for (let i = 0; i < counterGoal; i += DOTS_PER_ROW) {
    rows.push(Array.from({ length: Math.min(DOTS_PER_ROW, counterGoal - i) }, (_, j) => i + j));
  }
  const dot = space.lg;
  return (
    <View style={{ gap: space.sm }}>
      <View
        accessible
        accessibilityLabel={label}
        testID="next-level-meter"
        style={{ gap: space.xs }}
      >
        {rows.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row', gap: space.xs }}>
            {row.map((i) => (
              <View
                key={i}
                style={{
                  width: dot,
                  height: dot,
                  borderRadius: radius.pill,
                  backgroundColor: i < counter ? colors.primary : 'transparent',
                  borderWidth: 2,
                  borderColor: i < counter ? colors.primary : colors.track,
                }}
              />
            ))}
          </View>
        ))}
      </View>
      {caption ? (
        <Text variant="caption" color="inkMuted">
          {caption}
        </Text>
      ) : null}
    </View>
  );
}
