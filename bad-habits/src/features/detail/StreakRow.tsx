import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Period } from '@/domain/types';
import { streakLength } from '@/features/home/homeModel';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';

/** Streak length in the habit's own unit: "4 days", "1 week". */
export function useStreakText(period: Period): (count: number) => string {
  const { t } = useTranslation();
  return (count) => streakLength(period, count, t);
}

/** "Streak 4 days" left and "Best 7 days" right, both muted, at the end of Detail. */
export function StreakRow(p: { period: Period; current: number; best: number }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const text = useStreakText(p.period);
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
      <Text variant="caption" color="inkMuted" numeric style={{ flexShrink: 1 }}>
        {t('detail.streak', { value: text(p.current) })}
      </Text>
      <Text variant="caption" color="inkMuted" numeric style={{ flexShrink: 1 }}>
        {t('detail.best', { value: text(p.best) })}
      </Text>
    </View>
  );
}
