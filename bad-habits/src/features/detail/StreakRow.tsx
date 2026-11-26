import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Period } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';

const UNIT_KEYS = {
  day: 'detail.streakDay',
  week: 'detail.streakWeek',
  month: 'detail.streakMonth',
} as const;

/** Streak length in the habit's own unit: "4 days", "1 week". */
export function useStreakText(period: Period): (count: number) => string {
  const { t } = useTranslation();
  return (count) => t(UNIT_KEYS[period], { count });
}

/** "Current streak 4 days · Best 7 days". */
export function StreakRow(p: { period: Period; current: number; best: number }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const text = useStreakText(p.period);
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
      <Text variant="label" numeric style={{ flexShrink: 1 }}>
        {t('detail.currentStreak', { value: text(p.current) })}
      </Text>
      <Text variant="label" color="inkMuted" numeric style={{ flexShrink: 1 }}>
        {t('detail.bestStreak', { value: text(p.best) })}
      </Text>
    </View>
  );
}
