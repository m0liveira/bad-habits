import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { LOGO_GRID, logoShapes, SPLASH_WINDOW, type LogoLayer } from './logoShapes';

const circleViewBox = `${SPLASH_WINDOW.x} ${SPLASH_WINDOW.y} ${SPLASH_WINDOW.size} ${SPLASH_WINDOW.size}`;

/**
 * The sprout logo, a `size` dp square. `clip="none"` shows the whole 108 grid; `clip="circle"`
 * shows the round launcher window (units 18 to 90) cut to a circle, the native splash image.
 * `parts` draws only some layers (the splash animates the ground and sprout separately). The
 * scheme defaults to the app's; it is decorative, so screen readers skip it.
 */
export function Logo(p: {
  size: number;
  scheme?: 'light' | 'dark';
  clip?: 'circle' | 'none';
  parts?: readonly LogoLayer[];
}) {
  const theme = useTheme();
  const shapes = logoShapes(p.scheme ?? theme.scheme).filter(
    (s) => !p.parts || p.parts.includes(s.layer),
  );
  const paths = shapes.map((s) => (
    <Path key={s.id} testID={`logo-${s.id}`} d={s.d} fill={s.color} />
  ));
  const circle = p.clip === 'circle';
  const half = LOGO_GRID / 2;
  return (
    <Svg
      testID="logo"
      width={p.size}
      height={p.size}
      viewBox={circle ? circleViewBox : `0 0 ${LOGO_GRID} ${LOGO_GRID}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {circle ? (
        <>
          <Defs>
            <ClipPath id="logo-circle">
              <Circle testID="logo-clip-circle" cx={half} cy={half} r={SPLASH_WINDOW.size / 2} />
            </ClipPath>
          </Defs>
          <G testID="logo-clip" clipPath="url(#logo-circle)">
            {paths}
          </G>
        </>
      ) : (
        paths
      )}
    </Svg>
  );
}
