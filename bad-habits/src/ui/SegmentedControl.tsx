import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { ReadOnlyValue } from './ReadOnlyValue';
import { SlidingPill, useSlidingPill } from './SlidingPill';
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
  const { colors, radius, space } = useTheme();
  const pill = useSlidingPill(
    Math.max(
      0,
      p.options.findIndex((o) => o.value === p.value),
    ),
  );

  if (p.readOnly) {
    const selected = p.options.find((o) => o.value === p.value);
    return <ReadOnlyValue label={p.accessibilityLabel} value={selected?.label ?? ''} />;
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
      {pill.ready ? <SlidingPill style={pill.pillStyle} /> : null}
      {p.options.map((option, index) => {
        const checked = option.value === p.value;
        const ownFill = checked && !pill.ready;
        return (
          <Touchable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked }}
            onPress={() => p.onChange(option.value)}
            onLayout={pill.onSegmentLayout(index)}
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.sm,
              backgroundColor: ownFill ? colors.surface : 'transparent',
              borderWidth: 1,
              borderColor: ownFill ? colors.border : 'transparent',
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
