import { useMemo } from 'react';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { recapYears } from '@/domain/recap';
import { recapInputs } from '@/features/recap/useRecap';
import { useAppStore } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

/** One row per year with a review, newest first; nothing at all until a year has one. */
export function YearInReviewSection() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const bundles = useAppStore((s) => s.bundles);
  const today = useAppStore((s) => s.today);
  const years = useMemo(() => recapYears(recapInputs(bundles, today), today), [bundles, today]);

  if (years.length === 0) return null;
  return (
    <View style={{ gap: space.md }}>
      <Text variant="label" accessibilityRole="header">
        {t('recap.settingsTitle')}
      </Text>
      {years.map((year) => (
        <Button
          key={year}
          label={t('recap.settingsYear', { year })}
          tone="secondary"
          onPress={() => router.push(`/recap/${year}` as Href)}
        />
      ))}
    </View>
  );
}
