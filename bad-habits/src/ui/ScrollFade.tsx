import { useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';

/** Eased from the page colour to clear, so no band shows where the fade ends. */
const STOPS = [
  { offset: 0, opacity: 1 },
  { offset: 0.2, opacity: 0.88 },
  { offset: 0.4, opacity: 0.65 },
  { offset: 0.6, opacity: 0.38 },
  { offset: 0.8, opacity: 0.14 },
  { offset: 1, opacity: 0 },
];

/**
 * Wraps a scrolling area: content that scrolls up under the top edge fades into the page colour.
 * Give the content a top padding of at least `height` so nothing is faded at rest. `bleed`
 * stretches the fade past a padded parent, so edge borders and shadows fade too.
 */
export function ScrollFade(p: {
  children: ReactNode;
  height?: number;
  bleed?: number;
  testID?: string;
}) {
  const { colors, space } = useTheme();
  const height = p.height ?? space.xl;
  const bleed = p.bleed ?? 0;
  // Several fades can be mounted at once (tabs stay mounted); `:` and `«»` are not valid in a url(#id).
  const id = `fade${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <View style={styles.fill}>
      {p.children}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID={p.testID ?? 'scroll-fade'}
        style={[styles.fade, { left: -bleed, right: -bleed, height }]}
      >
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              {STOPS.map((s) => (
                <Stop
                  key={s.offset}
                  offset={s.offset}
                  stopColor={colors.bg}
                  stopOpacity={s.opacity}
                />
              ))}
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  fade: { position: 'absolute', top: 0 },
});
