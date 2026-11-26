import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { HabitState } from '@/domain/engine';
import { formatAmount } from '@/lib/format';
import type { AppSettings } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';

/**
 * The levels as steps: they rise left to right for build up and descend for cut down.
 * Past steps are `primary`, the current step adds a 2dp `ink` outline and a caption,
 * future steps are `track`.
 */
export function Staircase(p: { state: HabitState; currency: AppSettings['currency'] }) {
  const { t } = useTranslation();
  const { colors, radius, space } = useTheme();
  const { ladder, levelIndex, kind, measure } = p.state;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
      {ladder.map((target, i) => {
        const here = i === levelIndex;
        const rank = kind === 'cut_down' ? ladder.length - 1 - i : i;
        const text = formatAmount(target, measure, p.currency);
        const label = t(here ? 'detail.stepLabelHere' : 'detail.stepLabel', {
          level: i + 1,
          target: text,
        });
        return (
          <View
            key={i}
            accessible
            accessibilityLabel={label}
            style={{ flex: 1, alignItems: 'center', gap: space.xs }}
          >
            <View
              testID={`step-${i}`}
              style={{
                alignSelf: 'stretch',
                height: space['2xl'] + rank * space.lg,
                borderRadius: radius.sm,
                backgroundColor: i <= levelIndex ? colors.primary : colors.track,
                borderWidth: here ? 2 : 0,
                borderColor: colors.ink,
              }}
            />
            <Text variant="caption" numeric style={{ textAlign: 'center' }}>
              {text}
            </Text>
            {here ? (
              <Text variant="caption" color="inkMuted" style={{ textAlign: 'center' }}>
                {t('detail.here')}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
