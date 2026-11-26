import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Period } from '@/domain/types';
import type { CardModel } from '@/features/home/homeModel';
import { useTheme } from '@/theme/ThemeProvider';
import { Card } from '@/ui/Card';
import { ProgressBar } from '@/ui/ProgressBar';
import { QuickLogButton } from '@/ui/QuickLogButton';
import { SectionHeader } from '@/ui/SectionHeader';
import { Text } from '@/ui/Text';

const TITLE_KEYS = {
  day: 'home.sectionToday',
  week: 'home.sectionWeek',
  month: 'home.sectionMonth',
} as const;

/** The open period: progress, its status line and (unless read only) the log button. */
export function PeriodBox(p: { model: CardModel; period: Period; onLog?: () => void }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const { model } = p;
  return (
    <View>
      <SectionHeader title={t(TITLE_KEYS[p.period])} />
      <Card testID="period-box">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ flex: 1, gap: space.sm }}>
            <ProgressBar
              value={model.bar.value}
              max={model.bar.max}
              pace={model.bar.pace}
              tone={model.bar.tone}
              accessibilityLabel={model.statusText}
            />
            <Text variant="caption" numeric>
              {model.statusText}
            </Text>
          </View>
          {p.onLog ? (
            <QuickLogButton
              glyph={model.glyph}
              done={model.done}
              onPress={p.onLog}
              accessibilityLabel={model.a11yLogLabel}
              testID="detail-log"
            />
          ) : null}
        </View>
      </Card>
    </View>
  );
}
