import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { revisionInEffect } from '@/domain/engine';
import { useLogAction, type LogHost } from '@/features/logging/useLogAction';
import { selectHabitState } from '@/state/selectors';
import { useAppStore } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Card } from '@/ui/Card';
import { HabitIcon } from '@/ui/HabitIcon';
import { ProgressBar } from '@/ui/ProgressBar';
import { QuickLogButton } from '@/ui/QuickLogButton';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';
import { toCardModel } from './homeModel';

/**
 * One habit on the home list. The title row and the body both open the habit
 * (or its finish choice); the quick-log button is a separate target.
 * Renders nothing if the habit was just deleted.
 */
export const HabitCard = memo(function HabitCard(p: { habitId: string; host: LogHost }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const habit = useAppStore((s) => s.bundles[p.habitId]?.habit);
  const revisions = useAppStore((s) => s.bundles[p.habitId]?.revisions);
  const state = useAppStore((s) => (s.bundles[p.habitId] ? selectHabitState(s, p.habitId) : null));
  const today = useAppStore((s) => s.today);
  const currency = useAppStore((s) => s.settings.currency);
  const { quickLog } = useLogAction(p.habitId, p.host);
  const m = useMemo(
    () =>
      habit && state && revisions
        ? toCardModel(habit, state, revisionInEffect(revisions, today), t, currency)
        : null,
    [habit, state, revisions, today, t, currency],
  );
  if (!m) return null;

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
            <HabitIcon icon={m.icon} />
            <View style={{ flex: 1 }}>
              <Text variant="heading" numberOfLines={2}>
                {m.title}
              </Text>
              <Text variant="caption" color="inkMuted" numeric>
                {m.goalText}
              </Text>
            </View>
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
            accessibilityLabel={[m.progressText, m.leftText].filter(Boolean).join(', ')}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
            <Text variant="caption" numeric style={{ flexShrink: 1 }}>
              {m.progressText}
            </Text>
            <Text variant="caption" color="inkMuted" numeric style={{ flexShrink: 1 }}>
              {m.leftText}
            </Text>
          </View>
          {m.finishBanner ? (
            <Text variant="label" color="primary">
              {t('home.finishBanner')}
            </Text>
          ) : null}
        </Touchable>
      </View>
    </Card>
  );
});
