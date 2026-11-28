import Svg, { Line, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';

/** An open notebook page with a small sprout. Original line drawing, theme colours only. */
export function EmptyJournal() {
  const { colors } = useTheme();
  const page = {
    fill: colors.primarySoft,
    stroke: colors.ink,
    strokeWidth: 2,
    strokeLinejoin: 'round',
  } as const;
  const leaf = {
    fill: colors.surface,
    stroke: colors.inkMuted,
    strokeWidth: 2,
    strokeLinejoin: 'round',
  } as const;
  const rule = { stroke: colors.border, strokeWidth: 2, strokeLinecap: 'round' } as const;
  return (
    <Svg testID="illustration-journal" width={140} height={110} viewBox="0 0 140 110">
      <Path d="M70 24 C52 14 28 16 14 22 L14 92 C28 86 52 84 70 94 Z" {...page} />
      <Path d="M70 24 C88 14 112 16 126 22 L126 92 C112 86 88 84 70 94 Z" {...page} />
      <Line x1={70} y1={24} x2={70} y2={94} stroke={colors.ink} strokeWidth={2} />
      <Line x1={24} y1={40} x2={58} y2={38} {...rule} />
      <Line x1={24} y1={52} x2={52} y2={50} {...rule} />
      <Line x1={24} y1={64} x2={56} y2={63} {...rule} />
      <Line x1={84} y1={76} x2={116} y2={78} {...rule} />
      <Path d="M100 70 L100 46" stroke={colors.inkMuted} strokeWidth={2} strokeLinecap="round" />
      <Path d="M100 56 C92 56 88 50 88 44 C95 44 100 49 100 56 Z" {...leaf} />
      <Path d="M100 52 C100 46 105 41 112 41 C112 47 107 52 100 52 Z" {...leaf} />
      <Rect x={95} y={70} width={10} height={2} rx={1} fill={colors.inkMuted} />
    </Svg>
  );
}
