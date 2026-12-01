import { ChevronUp, Ellipsis } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type LayoutChangeEvent } from 'react-native';
import {
  HABIT_ICON_KEYS,
  isHabitIcon,
  suggestIcons,
  UNKNOWN_ICON,
  type HabitIconKey,
} from '@/domain/icons';
import { useTheme } from '@/theme/ThemeProvider';
import { size as sizeTokens, space as spaceTokens } from '@/theme/tokens';
import { Field } from '@/ui/Field';
import { HabitIcon } from '@/ui/HabitIcon';
import { Touchable } from '@/ui/Touchable';

/** Columns assumed before the first layout. */
const DEFAULT_COLUMNS = 6;
/** The "?" and More tiles take two of the columns of the first line. */
const FIXED_TILES = 2;

/** How many tiles of at least 48dp fit on one line of `width`; they then grow to fill it. */
export function iconColumns(width: number): number {
  const gap = spaceTokens.sm;
  return Math.max(3, Math.floor((width + gap) / (sizeTokens.touchMin + gap)));
}

/**
 * The keys after the "?" on the closed line: `count` icons suggested for the name, with the
 * chosen one kept in view (first) when it is not suggested. Tops up from the full set when the
 * suggestions run out.
 */
function rowFor(name: string, value: string, count: number): HabitIconKey[] {
  const suggested: HabitIconKey[] = suggestIcons(name, count + 1).filter((k) => k !== UNKNOWN_ICON);
  const keep =
    value !== UNKNOWN_ICON && isHabitIcon(value) && !suggested.slice(0, count).includes(value);
  const row = keep ? [value, ...suggested.filter((k) => k !== value)] : suggested;
  return row.slice(0, count);
}

/**
 * Icon choice: one line that starts with the "?" (a valid choice and the default), then icons
 * likely for the name as it is typed, and ends with "More". That opens the whole set below, and the
 * button moves to the end of it to close it again. Tiles grow to fill every line.
 */
export function IconPicker(p: { name: string; value: string; onChange(icon: string): void }) {
  const { t } = useTranslation();
  const { colors, radius, size, space } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [width, setWidth] = useState<number | null>(null);
  const columns = width === null ? DEFAULT_COLUMNS : iconColumns(width);
  const tileHeight = width === null ? size.touchMin : (width - (columns - 1) * space.sm) / columns;
  // The first line as it was when "More" opened; it holds until the list closes or the width changes.
  const [frozen, setFrozen] = useState<{ columns: number; keys: HabitIconKey[] } | null>(null);

  const value: string = isHabitIcon(p.value) ? p.value : UNKNOWN_ICON;
  const live = rowFor(p.name, p.value, columns - FIXED_TILES);
  const first = expanded && frozen && frozen.columns === columns ? frozen.keys : live;
  const keys: HabitIconKey[] = [
    UNKNOWN_ICON,
    ...first,
    ...(expanded ? HABIT_ICON_KEYS.filter((key) => !first.includes(key)) : []),
  ];

  const toggle = () => {
    setFrozen(expanded ? null : { columns, keys: live });
    setExpanded(!expanded);
  };
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const tile = (checked: boolean) => ({
    flex: 1,
    minWidth: 0,
    height: tileHeight,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radius.md,
    backgroundColor: checked ? colors.primary : colors.surfaceSunken,
  });
  const radio = (key: HabitIconKey) => {
    const checked = key === value;
    return (
      <Touchable
        key={key}
        testID={`icon-tile-${key}`}
        accessibilityRole="radio"
        accessibilityLabel={t(`icons.${key}`)}
        accessibilityState={{ checked }}
        minSize={0}
        hitSlop={0}
        onPress={() => p.onChange(key)}
        style={tile(checked)}
      >
        <HabitIcon icon={key} tile={false} color={checked ? 'onPrimary' : 'inkMuted'} />
      </Touchable>
    );
  };
  const MoreIcon = expanded ? ChevronUp : Ellipsis;
  const more = (
    <Touchable
      key="more"
      testID="icon-tile-more"
      accessibilityRole="button"
      accessibilityLabel={t('form.iconMore')}
      accessibilityState={{ expanded }}
      minSize={0}
      hitSlop={0}
      onPress={toggle}
      style={tile(false)}
    >
      <MoreIcon size={size.icon} strokeWidth={1.75} color={colors.inkMuted} />
    </Touchable>
  );

  const tiles = [...keys.map(radio), more];
  const rows = Array.from({ length: Math.ceil(tiles.length / columns) }, (_, i) =>
    tiles.slice(i * columns, (i + 1) * columns),
  );

  return (
    <Field label={t('form.icon')}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('form.icon')}
        style={{ gap: space.sm }}
      >
        {rows.map((row, i) => (
          <View
            key={i}
            testID={i === 0 ? 'icon-first-row' : 'icon-row'}
            onLayout={i === 0 ? onLayout : undefined}
            style={{ flexDirection: 'row', gap: space.sm }}
          >
            {row}
            {/* Keeps a short last line's tiles the size of the others. */}
            {Array.from({ length: columns - row.length }, (_, n) => (
              <View key={`empty-${n}`} style={{ flex: 1 }} />
            ))}
          </View>
        ))}
      </View>
    </Field>
  );
}
