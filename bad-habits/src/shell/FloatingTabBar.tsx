import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { useLift } from '@/ui/lift';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';

/** A floating, rounded tab bar inset like the cards, instead of an edge-to-edge bar. */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors, radius, scheme, size, space } = useTheme();
  const lift = useLift();
  const insets = useSafeAreaInsets();
  return (
    <View
      testID="tab-bar"
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          left: space.xl,
          right: space.xl,
          bottom: insets.bottom + space.md,
          height: size.navBarHeight,
          borderRadius: radius.lg,
          backgroundColor: colors.surfaceRaised,
          borderColor: colors.border,
          // Dark has no shadow, so a full 1 dp outline carries the edge; light keeps its hairline.
          borderWidth: scheme === 'dark' ? 1 : StyleSheet.hairlineWidth,
          padding: space.xs,
          gap: space.xs,
        },
        lift,
      ]}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const selected = state.index === index;
        const color = selected ? colors.primary : colors.inkMuted;
        const label = typeof options.title === 'string' ? options.title : route.name;
        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!selected && !event.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Touchable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={onPress}
            radius={radius.md}
            style={[
              styles.item,
              { backgroundColor: selected ? colors.primarySoft : 'transparent' },
            ]}
          >
            {options.tabBarIcon?.({ focused: selected, color, size: size.icon })}
            <Text variant="caption" style={{ color }}>
              {label}
            </Text>
          </Touchable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    flexDirection: 'row',
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
