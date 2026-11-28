import Svg, { Line, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';

/** A quiet shelf with two books. Original line drawing, theme colours only. */
export function EmptyShelf() {
  const { colors } = useTheme();
  const spine = { stroke: colors.inkMuted, strokeWidth: 2, strokeLinecap: 'round' } as const;
  return (
    <Svg testID="illustration-shelf" width={140} height={110} viewBox="0 0 140 110">
      <Rect
        x={34}
        y={32}
        width={16}
        height={56}
        rx={2}
        fill={colors.primarySoft}
        stroke={colors.ink}
        strokeWidth={2}
      />
      <Line x1={38} y1={44} x2={46} y2={44} {...spine} />
      <Rect
        x={54}
        y={42}
        width={14}
        height={46}
        rx={2}
        fill={colors.surface}
        stroke={colors.ink}
        strokeWidth={2}
      />
      <Line x1={58} y1={54} x2={64} y2={54} {...spine} />
      <Line
        x1={14}
        y1={90}
        x2={126}
        y2={90}
        stroke={colors.ink}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <Line
        x1={22}
        y1={98}
        x2={118}
        y2={98}
        stroke={colors.border}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}
