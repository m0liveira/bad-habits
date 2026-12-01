import {
  Apple,
  Bed,
  Beer,
  Bike,
  BookOpen,
  Brain,
  CircleHelp,
  Cigarette,
  Code,
  Coffee,
  Coins,
  Dog,
  Droplet,
  Dumbbell,
  Flower2,
  Footprints,
  Gamepad2,
  GraduationCap,
  Guitar,
  HeartPulse,
  House,
  Languages,
  Leaf,
  Moon,
  Mountain,
  Music,
  Palette,
  PenLine,
  PiggyBank,
  Pill,
  Salad,
  ShoppingCart,
  Smartphone,
  Smile,
  Sparkles,
  Sprout,
  Sun,
  Timer,
  Tv,
  Utensils,
  Wallet,
  Waves,
  Wine,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { isHabitIcon, UNKNOWN_ICON } from '@/domain/icons';
import type { HabitIconKey } from '@/domain/icons';
import { useTheme } from '@/theme/ThemeProvider';
import type { ColorToken } from '@/theme/tokens';
import { CrispSvg } from './CrispSvg';

const ICONS: Record<HabitIconKey, LucideIcon> = {
  'book-open': BookOpen,
  'pen-line': PenLine,
  'graduation-cap': GraduationCap,
  languages: Languages,
  brain: Brain,
  dumbbell: Dumbbell,
  footprints: Footprints,
  bike: Bike,
  waves: Waves,
  mountain: Mountain,
  'heart-pulse': HeartPulse,
  droplet: Droplet,
  apple: Apple,
  salad: Salad,
  utensils: Utensils,
  coffee: Coffee,
  wine: Wine,
  beer: Beer,
  cigarette: Cigarette,
  pill: Pill,
  moon: Moon,
  bed: Bed,
  sun: Sun,
  smile: Smile,
  music: Music,
  guitar: Guitar,
  palette: Palette,
  code: Code,
  smartphone: Smartphone,
  tv: Tv,
  'gamepad-2': Gamepad2,
  'piggy-bank': PiggyBank,
  wallet: Wallet,
  coins: Coins,
  'shopping-cart': ShoppingCart,
  leaf: Leaf,
  sprout: Sprout,
  'flower-2': Flower2,
  dog: Dog,
  house: House,
  sparkles: Sparkles,
  timer: Timer,
  unknown: CircleHelp,
};

const TILE = { sm: 30, md: 34, lg: 40 } as const;

/** A habit's line icon, on a soft rounded tile by default. Decorative: names carry the meaning. */
export function HabitIcon(p: {
  icon: string;
  size?: 'sm' | 'md' | 'lg';
  tile?: boolean;
  /** Stroke colour; `primary` by default. */
  color?: ColorToken;
  /** A raw stroke colour for theme-independent surfaces (the recap cards); wins over `color`. */
  tint?: string;
  /** The scale a parent draws it at (the share image); 1 by default. Keeps the glyph sharp. */
  scale?: number;
  testID?: string;
}) {
  const { colors, radius, size: sizes } = useTheme();
  const key: HabitIconKey = isHabitIcon(p.icon) ? p.icon : UNKNOWN_ICON;
  const Icon = ICONS[key];
  const box = TILE[p.size ?? 'md'];
  const glyph = Math.round(sizes.icon * (box / TILE.md));
  const mark = (
    <CrispSvg size={glyph} scale={p.scale ?? 1}>
      {(drawn) => (
        <Icon
          size={drawn}
          strokeWidth={1.75}
          color={p.tint ?? colors[p.color ?? 'primary']}
          testID={`habit-icon-${key}`}
        />
      )}
    </CrispSvg>
  );
  if (p.tile === false) {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID={p.testID}
      >
        {mark}
      </View>
    );
  }
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={p.testID}
      style={{
        width: box,
        height: box,
        borderRadius: radius.md,
        backgroundColor: colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {mark}
    </View>
  );
}
