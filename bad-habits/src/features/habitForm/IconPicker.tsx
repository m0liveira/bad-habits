import { ChevronUp, Ellipsis } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import {
  HABIT_ICON_KEYS,
  isHabitIcon,
  suggestIcons,
  UNKNOWN_ICON,
  type HabitIconKey,
} from '@/domain/icons';
import { useTheme } from '@/theme/ThemeProvider';
import { Field } from '@/ui/Field';
import { HabitIcon } from '@/ui/HabitIcon';
import { Touchable } from '@/ui/Touchable';

const SUGGESTED = 6;
/** Tile size; the Touchable's hit slop keeps the target at 48dp. */
const TILE = 44;

/** Icons suggested for the name, with the chosen one kept in view (first) when not suggested. */
function rowFor(name: string, value: string): HabitIconKey[] {
  const suggested = suggestIcons(name, SUGGESTED);
  const keep = value !== UNKNOWN_ICON && isHabitIcon(value) && !suggested.includes(value);
  return keep ? [value, ...suggested.slice(0, SUGGESTED - 1)] : suggested;
}

/**
 * Required icon choice: a row of likely icons for the name as it is typed, and "More" to open
 * the whole set. A "?" tile stands selected until an icon is picked.
 */
export function IconPicker(p: {
  name: string;
  value: string;
  onChange(icon: string): void;
  error?: string;
}) {
  const { t } = useTranslation();
  const { colors, radius, size, space } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const keys: readonly HabitIconKey[] = expanded ? HABIT_ICON_KEYS : rowFor(p.name, p.value);
  const tile = (checked: boolean) => ({
    width: TILE,
    height: TILE,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radius.md,
    backgroundColor: checked ? colors.primary : colors.surfaceSunken,
  });
  const MoreIcon = expanded ? ChevronUp : Ellipsis;

  return (
    <Field label={t('form.icon')} error={p.error} required>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('form.icon')}
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}
      >
        {p.value === UNKNOWN_ICON ? (
          <View
            accessible
            accessibilityRole="radio"
            accessibilityLabel={t('icons.unknown')}
            accessibilityState={{ checked: true }}
            style={tile(true)}
          >
            <HabitIcon icon={UNKNOWN_ICON} tile={false} color="onPrimary" />
          </View>
        ) : null}
        {keys.map((key) => {
          const checked = key === p.value;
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
        })}
        <Touchable
          accessibilityRole="button"
          accessibilityLabel={t('form.iconMore')}
          accessibilityState={{ expanded }}
          minSize={TILE}
          onPress={() => setExpanded((open) => !open)}
          style={tile(false)}
        >
          <MoreIcon size={size.icon} strokeWidth={1.75} color={colors.inkMuted} />
        </Touchable>
      </View>
    </Field>
  );
}
