import { screen } from '@testing-library/react-native';
import { palettes } from '@/theme/tokens';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { ProgressBar } from '../ProgressBar';

const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

describe('ProgressBar', () => {
  it('exposes progressbar semantics', async () => {
    await renderWithProviders(
      <ProgressBar value={1} max={3} tone="onPace" accessibilityLabel="Gym" />,
    );
    const bar = screen.getByRole('progressbar');
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 3, now: 1 });
  });

  it('colours the fill by tone', async () => {
    await renderWithProviders(
      <ProgressBar value={1} max={3} tone="behind" accessibilityLabel="Gym" testID="bar" />,
    );
    expect(flat(screen.getByTestId('bar-fill').props.style).backgroundColor).toBe(
      palettes.light.behind,
    );
  });

  it('shows the pace tick only when pace is given', async () => {
    const view = await renderWithProviders(
      <ProgressBar value={1} max={3} pace={2} tone="onPace" accessibilityLabel="Gym" />,
    );
    expect(screen.getByTestId('pace-tick')).toBeTruthy();
    await view.rerender(<ProgressBar value={1} max={3} tone="onPace" accessibilityLabel="Gym" />);
    expect(screen.queryByTestId('pace-tick')).toBeNull();
  });

  it('clamps now and describes the tone in words', async () => {
    await renderWithProviders(
      <ProgressBar value={5} max={3} tone="over" accessibilityLabel="Gym" />,
    );
    expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({
      min: 0,
      max: 3,
      now: 3,
      text: 'over the limit',
    });
  });
});
