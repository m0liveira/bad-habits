import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { HabitState } from '@/domain/engine';
import type { ISODate } from '@/domain/types';
import type { AppSettings } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { SectionHeader } from '@/ui/SectionHeader';
import { Text } from '@/ui/Text';
import { nextLevelSentence } from './nextLevel';

const UNIT_KEYS = {
  day: 'detail.meterDay',
  week: 'detail.meterWeek',
  month: 'detail.meterMonth',
} as const;

const SEGMENT_GAP = 3;

/**
 * "NEXT LEVEL · 4 / 14 good days", a thin bar with one segment per good period needed
 * (filled `primary` up to the counter, the rest `track`) and the sentence that explains it.
 */
export function NextLevelMeter(p: {
  state: HabitState;
  today: ISODate;
  currency: AppSettings['currency'];
  /** What a count habit counts, named in the sentence's target. */
  unit?: string | null;
  unitOne?: string | null;
}) {
  const { t } = useTranslation();
  const { colors, radius, size, space } = useTheme();
  const { counter, counterGoal, period, ladder, levelIndex } = p.state;
  const filled = Math.min(counter, counterGoal);
  const unit = t(UNIT_KEYS[period], { count: counterGoal });
  const label = t('detail.meter', {
    count: filled,
    goal: counterGoal,
    unit,
    next: t(levelIndex >= ladder.length - 1 ? 'detail.nextFinish' : 'detail.nextLevel'),
  });
  return (
    <View>
      <SectionHeader
        title={t('detail.nextLevelTitle')}
        trailing={t('detail.goodCount', { count: filled, goal: counterGoal, unit })}
      />
      <View
        accessible
        accessibilityLabel={label}
        testID="next-level-meter"
        style={{ flexDirection: 'row', gap: SEGMENT_GAP, marginBottom: space.sm }}
      >
        {Array.from({ length: counterGoal }, (_, i) => (
          <View
            key={i}
            testID={i < filled ? 'meter-segment-filled' : 'meter-segment-empty'}
            style={{
              flex: 1,
              height: size.progressBar,
              borderRadius: radius.sm / 2,
              backgroundColor: i < filled ? colors.primary : colors.track,
            }}
          />
        ))}
      </View>
      <Text variant="caption" color="inkMuted">
        {nextLevelSentence(p.state, p.today, t, p.currency, p.unit, p.unitOne)}
      </Text>
    </View>
  );
}
