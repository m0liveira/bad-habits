import type { ReactNode } from 'react';
import { View } from 'react-native';

/**
 * A square drawing inside a view that is scaled by `scale`. On Android react-native-svg draws a
 * bitmap of its own layout size, so a scaled parent would blur it: this draws it at the size it
 * ends up with (rounded up, as an Svg's size is whole dp) and scales it back into its place.
 */
export function CrispSvg(p: { size: number; scale: number; children(size: number): ReactNode }) {
  if (p.scale === 1) return p.children(p.size);
  const drawn = Math.ceil(p.size * p.scale);
  return (
    <View style={{ width: p.size, height: p.size }}>
      <View
        style={{
          width: drawn,
          height: drawn,
          transform: [{ scale: p.size / drawn }],
          transformOrigin: 'top left',
        }}
      >
        {p.children(drawn)}
      </View>
    </View>
  );
}
