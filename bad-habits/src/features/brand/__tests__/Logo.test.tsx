import { screen } from '@testing-library/react-native';
import { processColor } from 'react-native';
import { palettes } from '@/theme/tokens';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { Logo } from '../Logo';
import { logoShapes } from '../logoShapes';

const ids = logoShapes('light').map((s) => s.id);
const path = (id: string) => screen.getByTestId(`logo-${id}`, { hidden: true });
/** react-native-svg hands its native view the fill as a processed colour. */
const fillOf = (id: string) => (path(id).props.fill as { payload: number }).payload;
const viewBoxOf = () => {
  const svg = screen.getByTestId('logo', { hidden: true }).props;
  return [svg.minX, svg.minY, svg.vbWidth, svg.vbHeight, svg.width, svg.height];
};

describe('Logo', () => {
  it.each(['light', 'dark'] as const)(
    'draws one path per shape in the %s colours',
    async (scheme) => {
      await renderWithProviders(<Logo size={96} scheme={scheme} />);
      for (const shape of logoShapes(scheme)) {
        expect(path(shape.id).props.d).toBe(shape.d);
        expect(fillOf(shape.id)).toBe(processColor(shape.color));
      }
      expect(fillOf('background')).toBe(processColor(palettes[scheme].bg));
      expect(fillOf('leafLeft')).toBe(processColor(palettes[scheme].primary));
      expect(fillOf('eyeLeft')).toBe(processColor(palettes[scheme].bg));
      expect(fillOf('ground')).toBe(processColor(palettes[scheme].miss));
    },
  );

  it("follows the app's scheme when none is given", async () => {
    await renderWithProviders(<Logo size={96} />, { scheme: 'dark' });
    expect(fillOf('ground')).toBe(processColor(palettes.dark.miss));
  });

  it('shows the whole 108 grid at the given size without a clip', async () => {
    await renderWithProviders(<Logo size={96} />);
    expect(viewBoxOf()).toEqual([0, 0, 108, 108, 96, 96]);
    expect(screen.queryByTestId('logo-clip', { hidden: true })).toBeNull();
    for (const id of ids) expect(path(id)).toBeTruthy();
  });

  it('clip="circle" shows the round window clipped to a circle, like the native splash', async () => {
    await renderWithProviders(<Logo size={192} clip="circle" />);
    expect(viewBoxOf()).toEqual([18, 18, 72, 72, 192, 192]);
    const clipped = screen.getByTestId('logo-clip', { hidden: true });
    expect(clipped.props.clipPath).toBe('logo-circle');
    const circle = screen.getByTestId('logo-clip-circle', { hidden: true });
    expect([circle.props.cx, circle.props.cy, circle.props.r].map(Number)).toEqual([54, 54, 36]);
    for (const id of ids) expect(path(id)).toBeTruthy();
  });

  it('draws only the parts asked for', async () => {
    await renderWithProviders(<Logo size={96} parts={['ground']} />);
    expect(path('ground')).toBeTruthy();
    expect(screen.queryByTestId('logo-stem', { hidden: true })).toBeNull();
    expect(screen.queryByTestId('logo-background', { hidden: true })).toBeNull();
  });

  it('is hidden from screen readers', async () => {
    await renderWithProviders(<Logo size={96} />);
    const svg = screen.getByTestId('logo', { hidden: true });
    expect(svg.props.accessibilityElementsHidden).toBe(true);
    expect(svg.props.importantForAccessibility).toBe('no-hide-descendants');
  });
});
