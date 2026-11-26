import { Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';
import { Touchable } from './Touchable';

/**
 * Pick one option. With `readOnly` it shows the chosen label with a lock and
 * an explanation instead of controls that look disabled.
 */
export function SegmentedControl<T extends string>(p: {
  options: { value: T; label: string }[];
  value: T;
  onChange(v: T): void;
  readOnly?: boolean;
  accessibilityLabel: string;
}) {
  const { t } = useTranslation();
  const { colors, radius, size, space } = useTheme();

  if (p.readOnly) {
    const selected = p.options.find((o) => o.value === p.value);
    return (
      <View
        accessible
        accessibilityLabel={`${p.accessibilityLabel}: ${selected?.label ?? ''}. ${t('form.readOnly')}`}
        style={{
          backgroundColor: colors.surfaceSunken,
          borderRadius: radius.sm,
          minHeight: size.touchMin,
          paddingHorizontal: space.lg,
          paddingVertical: space.sm,
          justifyContent: 'center',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Lock size={size.icon * 0.75} strokeWidth={1.75} color={colors.inkMuted} />
          <Text>{selected?.label}</Text>
        </View>
        <Text variant="caption" color="inkMuted">
          {t('form.readOnly')}
        </Text>
      </View>
    );
  }

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={p.accessibilityLabel}
      style={{
        flexDirection: 'row',
        backgroundColor: colors.surfaceSunken,
        borderRadius: radius.sm,
        padding: space.xs,
        gap: space.sm,
      }}
    >
      {p.options.map((option) => {
        const checked = option.value === p.value;
        return (
          <Touchable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked }}
            onPress={() => p.onChange(option.value)}
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.sm,
              backgroundColor: checked ? colors.surface : 'transparent',
              borderWidth: 1,
              borderColor: checked ? colors.border : 'transparent',
            }}
          >
            <Text variant="label" color={checked ? 'ink' : 'inkMuted'}>
              {option.label}
            </Text>
          </Touchable>
        );
      })}
    </View>
  );
}
