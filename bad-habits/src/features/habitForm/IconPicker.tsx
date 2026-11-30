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
import { space as spaceTokens } from '@/theme/tokens';
import { Field } from '@/ui/Field';
import { HabitIcon } from '@/ui/HabitIcon';
import { Touchable } from '@/ui/Touchable';

/** Tile size; the Touchable's hit slop keeps the target at 48dp. */
const TILE = 44;
/** Columns assumed before the first layout. */
const DEFAULT_COLUMNS = 6;
/** The "?" and More tiles take two of the columns of the first line. */
const FIXED_TILES = 2;

/** How many tiles fit on one line of `width`, with the same gap the tiles are laid out with. */
export function iconColumns(width: number): number {
  const gap = spaceTokens.sm;
  return Math.max(3, Math.floor((width + gap) / (TILE + gap)));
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
 * likely for the name as it is typed, and ends with "More", which opens the whole set below.
 */
export function IconPicker(p: { name: string; value: string; onChange(icon: string): void }) {
  const { t } = useTranslation();
  const { colors, radius, size, space } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [columns, setColumns] = useState(DEFAULT_COLUMNS);
  // The first line as it was when "More" opened; it holds until the list closes or the width changes.
  const [frozen, setFrozen] = useState<{ columns: number; keys: HabitIconKey[] } | null>(null);

  const value: string = isHabitIcon(p.value) ? p.value : UNKNOWN_ICON;
  const live = rowFor(p.name, p.value, columns - FIXED_TILES);
  const first = expanded && frozen && frozen.columns === columns ? frozen.keys : live;
  const below = expanded
    ? HABIT_ICON_KEYS.filter((key) => !first.includes(key))
    : ([] as HabitIconKey[]);

  const toggle = () => {
    setFrozen(expanded ? null : { columns, keys: live });
    setExpanded(!expanded);
  };
  const onLayout = (e: LayoutChangeEvent) => {
    const next = iconColumns(e.nativeEvent.layout.width);
    if (next !== columns) setColumns(next);
  };

  const tile = (checked: boolean) => ({
    width: TILE,
    height: TILE,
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
        accessibilityRole="radio"
        accessibilityLabel={t(`icons.${key}`)}
        accessibilityState={{ checked }}
        minSize={TILE}
        onPress={() => p.onChange(key)}
        style={tile(checked)}
      >
        <HabitIcon icon={key} tile={false} color={checked ? 'onPrimary' : 'inkMuted'} />
      </Touchable>
    );
  };
  const MoreIcon = expanded ? ChevronUp : Ellipsis;

  return (
    <Field label={t('form.icon')}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('form.icon')}
        style={{ gap: space.sm }}
      >
        <View
          testID="icon-first-row"
          onLayout={onLayout}
          style={{ flexDirection: 'row', gap: space.sm }}
        >
          {radio(UNKNOWN_ICON)}
          {first.map(radio)}
          <Touchable
            accessibilityRole="button"
            accessibilityLabel={t('form.iconMore')}
            accessibilityState={{ expanded }}
            minSize={TILE}
            onPress={toggle}
            style={tile(false)}
          >
            <MoreIcon size={size.icon} strokeWidth={1.75} color={colors.inkMuted} />
          </Touchable>
        </View>
        {expanded ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {below.map(radio)}
          </View>
        ) : null}
      </View>
    </Field>
  );
}
