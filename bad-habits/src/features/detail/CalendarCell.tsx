import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ChevronsUp } from 'lucide-react-native';
import type { ISODate } from '@/domain/types';
import { formatISO } from '@/features/home/homeModel';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';
import type { DayCell } from './calendarModel';

const STATE_TEXT = {
  hit: 'detail.dayHit',
  miss: 'detail.dayMiss',
  levelUp: 'detail.dayLevelUp',
} as const;

/**
 * One day. Hit is a soft filled cell with a dot, miss a hollow `miss` ring (no cross, no red),
 * level-up a hit with chevrons, today a 2dp `ink` outline. Muted and future days fade.
 */
export const CalendarCell = memo(function CalendarCell(p: {
  cell: DayCell;
  selected: boolean;
  onPress(date: ISODate): void;
}) {
  const { t } = useTranslation();
  const { colors, radius, size, space } = useTheme();
  const { cell } = p;
  if (cell.date === null) return <View style={{ flex: 1, height: size.calendarCellMin }} />;
  const { date, state } = cell;
  const filled = state === 'hit' || state === 'levelUp';
  const ring = cell.isToday ? colors.ink : state === 'miss' ? colors.miss : 'transparent';
  const parts = [
    formatISO(date, { month: 'long', day: 'numeric' }),
    cell.isToday ? t('detail.dayToday') : null,
    state in STATE_TEXT ? t(STATE_TEXT[state as keyof typeof STATE_TEXT]) : null,
    state === 'muted' ? t('detail.dayNotCounted') : null,
    cell.hasLogs ? t('detail.dayLogged') : null,
  ];
  return (
    <Touchable
      testID={`day-${date}`}
      accessibilityRole="button"
      accessibilityLabel={parts.filter(Boolean).join(', ')}
      accessibilityState={{ disabled: !cell.tappable, selected: p.selected }}
      disabled={!cell.tappable}
      minSize={size.calendarCellMin}
      hitSlop={0}
      onPress={() => p.onPress(date)}
      style={{
        flex: 1,
        height: size.calendarCellMin,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.sm,
        borderWidth: 2,
        borderColor: ring,
        backgroundColor: filled
          ? colors.primarySoft
          : p.selected
            ? colors.surfaceSunken
            : undefined,
        opacity: state === 'future' ? 0.4 : state === 'muted' ? 0.5 : 1,
      }}
    >
      <Text variant="caption" numeric color={state === 'muted' ? 'inkMuted' : 'ink'}>
        {cell.label}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, height: space.sm }}>
        {filled ? (
          <View
            style={{
              width: space.sm,
              height: space.sm,
              borderRadius: radius.pill,
              backgroundColor: colors.primary,
            }}
          />
        ) : null}
        {state === 'levelUp' ? (
          <ChevronsUp
            testID="icon-level-up"
            size={space.md}
            strokeWidth={2}
            color={colors.primary}
          />
        ) : null}
        {cell.hasLogs && !filled ? (
          <View
            style={{
              width: space.xs,
              height: space.xs,
              borderRadius: radius.pill,
              backgroundColor: colors.ink,
            }}
          />
        ) : null}
      </View>
    </Touchable>
  );
});
