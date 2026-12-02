import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { SlidingPill, useSlidingPill } from './SlidingPill';
import { Text } from './Text';
import { Touchable } from './Touchable';

/** Switch between views of the same list. Each tab may carry a small muted count after its label. */
export function SegmentedTabs<T extends string>(p: {
  tabs: { value: T; label: string; count?: string }[];
  value: T;
  onChange(v: T): void;
  accessibilityLabel: string;
}) {
  const { colors, radius, space } = useTheme();
  const pill = useSlidingPill(
    Math.max(
      0,
      p.tabs.findIndex((tab) => tab.value === p.value),
    ),
  );
  return (
    <View
      accessibilityRole="tablist"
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
      {p.tabs.map((tab, index) => {
        const selected = tab.value === p.value;
        const ownFill = selected && !pill.ready;
        return (
          <Touchable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityLabel={tab.count ? `${tab.label}, ${tab.count}` : tab.label}
            accessibilityState={{ selected }}
            onPress={() => p.onChange(tab.value)}
            onLayout={pill.onSegmentLayout(index)}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: space.xs,
              borderRadius: radius.sm,
              backgroundColor: ownFill ? colors.surface : 'transparent',
              borderWidth: 1,
              borderColor: ownFill ? colors.border : 'transparent',
            }}
          >
            <Text variant="label" color={selected ? 'ink' : 'inkMuted'}>
              {tab.label}
            </Text>
            {tab.count ? (
              <Text variant="caption" color="inkMuted" numeric>
                {tab.count}
              </Text>
            ) : null}
          </Touchable>
        );
      })}
    </View>
  );
}
