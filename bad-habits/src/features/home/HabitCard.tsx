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
import { toCardModel } from './homeModel';

/** How much a met card fades once it has sunk below the open ones (spec §5.4). */
const MET_OPACITY = 0.72;

/**
 * One habit on the home list (layout B). The whole card is one press target that opens the habit
 * (or its finish choice) and reads its goal and progress; the quick-log button is its own target.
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
  const label = [
    m.title,
    m.goalText,
    m.progressText,
    m.leftText,
    m.finishBanner ? t('home.finishBanner') : '',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View testID={`habit-fade-${m.id}`} style={{ opacity: m.met ? MET_OPACITY : 1 }}>
      <Card testID={`habit-card-${m.id}`} onPress={open} accessibilityLabel={label}>
        <View style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <HabitIcon icon={m.icon} size="sm" />
            <View style={{ flex: 1 }}>
              <Text variant="heading" numberOfLines={2}>
                {m.title}
              </Text>
              <Text variant="caption" color="inkMuted" numeric>
                {m.goalText}
              </Text>
            </View>
            <QuickLogButton
              glyph={m.glyph}
              done={m.done}
              onPress={quickLog}
              accessibilityLabel={m.a11yLogLabel}
              testID={`quick-log-${m.id}`}
            />
          </View>
          <View style={{ gap: space.sm }}>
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
          </View>
          {m.finishBanner ? (
            <Text variant="label" color="primary">
              {t('home.finishBanner')}
            </Text>
          ) : null}
        </View>
      </Card>
    </View>
  );
});
