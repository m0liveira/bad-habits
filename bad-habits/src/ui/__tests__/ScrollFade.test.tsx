import { screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { ScrollFade } from '../ScrollFade';
import { useTheme } from '@/theme/ThemeProvider';

function Probe() {
  const { colors } = useTheme();
  return <Text testID="bg">{colors.bg}</Text>;
}

type Node = { props?: Record<string, unknown>; children?: (Node | string)[] | null };

/** Every host node in the rendered tree that satisfies `keep`. */
function collect(keep: (props: Record<string, unknown>) => boolean): Record<string, unknown>[] {
  const found: Record<string, unknown>[] = [];
  const walk = (node: Node | string) => {
    if (typeof node === 'string') return;
    if (node.props && keep(node.props)) found.push(node.props);
    for (const c of node.children ?? []) walk(c);
  };
  const tree = screen.toJSON();
  for (const n of Array.isArray(tree) ? tree : [tree]) if (n) walk(n as Node);
  return found;
}

/** The gradient's stops as the SVG layer holds them: offsets with ARGB colours. */
function stops() {
  const gradient = collect((p) => Array.isArray(p.gradient))[0]?.gradient as number[];
  const out: { offset: number; alpha: number; rgb: number }[] = [];
  for (let i = 0; i < gradient.length; i += 2) {
    const argb = gradient[i + 1]! >>> 0;
    out.push({ offset: gradient[i]!, alpha: (argb >>> 24) / 255, rgb: argb & 0xffffff });
  }
  return out;
}

describe('ScrollFade', () => {
  it('draws a fade from the background colour at the top', async () => {
    await renderWithProviders(
      <>
        <Probe />
        <ScrollFade>
          <Text>content</Text>
        </ScrollFade>
      </>,
    );
    const bg = screen.getByTestId('bg').props.children;
    const s = stops();
    expect(s.length).toBeGreaterThanOrEqual(2);
    expect(s.every((x) => x.rgb === parseInt(bg.slice(1), 16))).toBe(true);
    expect(s[0]!.alpha).toBe(1);
    expect(s[s.length - 1]!.alpha).toBe(0);
    const opacities = s.map((x) => x.alpha);
    expect([...opacities].sort((a, b) => b - a)).toEqual(opacities);
    expect(collect((p) => p.testID === 'scroll-fade')[0]?.pointerEvents).toBe('none');
    expect(screen.getByText('content')).toBeTruthy();
  });

  it('hides the fade from screen readers', async () => {
    await renderWithProviders(
      <ScrollFade>
        <Text>content</Text>
      </ScrollFade>,
    );
    const fade = collect((p) => p.testID === 'scroll-fade')[0];
    expect(fade?.accessibilityElementsHidden).toBe(true);
    expect(fade?.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('gives each fade its own gradient id', async () => {
    await renderWithProviders(
      <>
        <ScrollFade testID="a">
          <Text>a</Text>
        </ScrollFade>
        <ScrollFade testID="b">
          <Text>b</Text>
        </ScrollFade>
      </>,
    );
    const ids = collect((p) => Array.isArray(p.gradient)).map((p) => p.name);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toMatch(/^[\w-]+$/);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it('spans the bleed on both sides with a band that has no width of its own', async () => {
    await renderWithProviders(
      <ScrollFade bleed={20} height={24}>
        <Text>content</Text>
      </ScrollFade>,
    );
    const band = collect((p) => p.testID === 'scroll-fade')[0];
    const style = StyleSheet.flatten(band?.style as never) as Record<string, unknown>;
    expect(style).toMatchObject({
      position: 'absolute',
      top: 0,
      left: -20,
      right: -20,
      height: 24,
    });
    expect(style.width).toBeUndefined();
    const svg = collect((p) => 'bbWidth' in p)[0];
    expect(svg?.bbWidth).toBe('100%');
    expect(svg?.bbHeight).toBe('100%');
  });
});
