import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Check, ChevronLeft, ChevronRight, Circle } from 'lucide-react-native';
import { parseISO, type HabitState } from '@/domain/engine';
import type { Habit, ISODate, LogEntry } from '@/domain/types';
import { formatISODate } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';
import { SlidingText } from '@/ui/SlidingText';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';
import { CalendarCell } from './CalendarCell';
import { buildCalendarMonth } from './calendarModel';

const SWIPE_DISTANCE = 48;
const INITIALS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

function ResultMark(p: { result: 'good' | 'miss' | null | undefined; kind: 'row' | 'month' }) {
  const { t } = useTranslation();
  const { colors, space } = useTheme();
  if (!p.result) return null;
  const good = p.result === 'good';
  const key =
    p.kind === 'row'
      ? good
        ? 'detail.rowGood'
        : 'detail.rowMiss'
      : good
        ? 'detail.monthGood'
        : 'detail.monthMiss';
  const Icon = good ? Check : Circle;
  return (
    <View accessible accessibilityLabel={t(key)} testID={`result-${p.kind}-${p.result}`}>
      <Icon size={space.lg} strokeWidth={2} color={good ? colors.primary : colors.miss} />
    </View>
  );
}

/** A swipeable month grid; the arrows are the accessible alternative to swiping. */
export function Calendar(p: {
  habit: Habit;
  state: HabitState;
  logs: LogEntry[];
  today: ISODate;
  selected?: ISODate | null;
  onDayPress(date: ISODate): void;
}) {
  const { t } = useTranslation();
  const { colors, space } = useTheme();
  const initial = parseISO(p.today);
  const [shown, setShown] = useState({ year: initial.y, month: initial.m });
  const { year, month } = shown;
  const move = useCallback(
    (delta: number) =>
      setShown((s) => {
        const index = s.year * 12 + (s.month - 1) + delta;
        return { year: Math.floor(index / 12), month: (index % 12) + 1 };
      }),
    [],
  );
  const model = useMemo(
    () =>
      buildCalendarMonth({
        year,
        month,
        habit: p.habit,
        state: p.state,
        logs: p.logs,
        today: p.today,
        weekStart: p.habit.weekStart,
      }),
    [year, month, p.habit, p.state, p.logs, p.today],
  );
  const swipe = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .activeOffsetX([-24, 24])
        .failOffsetY([-16, 16])
        .onEnd((e) => {
          if (e.translationX <= -SWIPE_DISTANCE) move(1);
          else if (e.translationX >= SWIPE_DISTANCE) move(-1);
        }),
    [move],
  );
  const title = formatISODate(`${year}-${String(month).padStart(2, '0')}-01`, {
    month: 'long',
    year: 'numeric',
  });
  const weekdays = Array.from({ length: 7 }, (_, i) => INITIALS[(p.habit.weekStart + i) % 7]);
  const rowEnd = { width: space.xl, alignItems: 'center' as const };

  return (
    <GestureDetector gesture={swipe}>
      <View style={{ gap: space.xs }} testID="calendar">
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Touchable
            accessibilityRole="button"
            accessibilityLabel={t('detail.prevMonth')}
            onPress={() => move(-1)}
            style={{ alignItems: 'center', justifyContent: 'center' }}
          >
            <ChevronLeft size={space['2xl']} strokeWidth={1.75} color={colors.ink} />
          </Touchable>
          <View
            style={{
              flexShrink: 1,
              minWidth: 0,
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.sm,
            }}
          >
            <View style={{ flexShrink: 1, minWidth: 0 }}>
              <SlidingText variant="heading" accessibilityRole="header">
                {title}
              </SlidingText>
            </View>
            <ResultMark result={model.monthResult} kind="month" />
          </View>
          <Touchable
            accessibilityRole="button"
            accessibilityLabel={t('detail.nextMonth')}
            onPress={() => move(1)}
            style={{ alignItems: 'center', justifyContent: 'center' }}
          >
            <ChevronRight size={space['2xl']} strokeWidth={1.75} color={colors.ink} />
          </Touchable>
        </View>
        <View style={{ flexDirection: 'row' }} importantForAccessibility="no-hide-descendants">
          {weekdays.map((d, i) => (
            <Text
              key={i}
              variant="caption"
              color="inkMuted"
              style={{ flex: 1, textAlign: 'center' }}
            >
              {t(`form.dayInitials.${d}`)}
            </Text>
          ))}
          <View style={rowEnd} />
        </View>
        {model.weeks.map((week, w) => (
          <View key={w} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {week.cells.map((cell, c) => (
              <CalendarCell
                key={c}
                cell={cell}
                selected={cell.date !== null && cell.date === p.selected}
                onPress={p.onDayPress}
              />
            ))}
            <View style={rowEnd}>
              <ResultMark result={week.rowResult} kind="row" />
            </View>
          </View>
        ))}
      </View>
    </GestureDetector>
  );
}
