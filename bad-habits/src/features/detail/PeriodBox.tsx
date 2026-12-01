import type { ComponentProps, ReactNode } from 'react';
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
  day: 'detail.today',
  week: 'detail.thisWeek',
  month: 'detail.thisMonth',
} as const;

/**
 * The open period: progress, its status line, (unless read only) the log button, and below a
 * hairline the `children`, the period's entries.
 */
export function PeriodBox(p: {
  model: CardModel;
  period: Period;
  onLog?: () => void;
  /** Lets the log button be held to count (count habits, never when read only). */
  hold?: ComponentProps<typeof QuickLogButton>['hold'];
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const { colors, space } = useTheme();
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
              accessibilityLabel={[model.progressText, model.leftText].filter(Boolean).join(', ')}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
              <Text variant="caption" numeric style={{ flexShrink: 1 }}>
                {model.progressText}
              </Text>
              <Text variant="caption" color="inkMuted" numeric style={{ flexShrink: 1 }}>
                {model.leftText}
              </Text>
            </View>
          </View>
          {p.onLog ? (
            <QuickLogButton
              glyph={model.glyph}
              done={model.done}
              onPress={p.onLog}
              hold={p.hold}
              accessibilityLabel={model.a11yLogLabel}
              testID="detail-log"
            />
          ) : null}
        </View>
        {p.children ? (
          <View
            style={{
              gap: space.md,
              marginTop: space.md,
              paddingTop: space.md,
              borderTopWidth: 1,
              borderTopColor: colors.border,
            }}
          >
            {p.children}
          </View>
        ) : null}
      </Card>
    </View>
  );
}
