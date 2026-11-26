import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLogAction } from '@/features/logging/useLogAction';
import { selectHabitState } from '@/state/selectors';
import { useAppStore } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Card } from '@/ui/Card';
import { ProgressBar } from '@/ui/ProgressBar';
import { QuickLogButton } from '@/ui/QuickLogButton';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';
import { toCardModel } from './homeModel';

/**
 * One habit on the home list. The title row and the body both open the habit
 * (or its finish choice); the quick-log button is a separate target.
 */
export const HabitCard = memo(function HabitCard(p: {
  habitId: string;
  onNotice(message: string): void;
}) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const habit = useAppStore((s) => s.bundles[p.habitId].habit);
  const state = useAppStore((s) => selectHabitState(s, p.habitId));
  const currency = useAppStore((s) => s.settings.currency);
  const { quickLog, sheet } = useLogAction(p.habitId, { onNotice: p.onNotice });
  const m = useMemo(() => toCardModel(habit, state, t, currency), [habit, state, t, currency]);

  const open = () => router.push(m.finishBanner ? `/habit/${m.id}/finish` : `/habit/${m.id}`);

  return (
    <Card testID={`habit-card-${m.id}`}>
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Touchable
            accessibilityRole="button"
            accessibilityLabel={m.title}
            onPress={open}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}
          >
            <Text variant="heading">{m.emoji}</Text>
            <Text variant="heading" style={{ flex: 1 }} numberOfLines={2}>
              {m.title}
            </Text>
          </Touchable>
          <QuickLogButton
            glyph={m.glyph}
            done={m.done}
            onPress={quickLog}
            accessibilityLabel={m.a11yLogLabel}
            testID={`quick-log-${m.id}`}
          />
        </View>
        <Touchable accessible={false} onPress={open} style={{ gap: space.sm }}>
          <ProgressBar
            value={m.bar.value}
            max={m.bar.max}
            pace={m.bar.pace}
            tone={m.bar.tone}
            accessibilityLabel={m.statusText}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
            <Text variant="caption" numeric style={{ flexShrink: 1 }}>
              {m.statusText}
            </Text>
            <Text variant="caption" color="inkMuted" numeric style={{ flexShrink: 1 }}>
              {m.levelTag}
            </Text>
          </View>
          {m.finishBanner ? (
            <Text variant="label" color="primary">
              {t('home.finishBanner')}
            </Text>
          ) : null}
        </Touchable>
      </View>
      {sheet}
    </Card>
  );
});
