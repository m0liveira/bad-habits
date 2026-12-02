import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import * as Reanimated from 'react-native-reanimated';
import { palettes } from '@/theme/tokens';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { easeOut } from '../motion';
import { SegmentedControl } from '../SegmentedControl';
import { SegmentedTabs } from '../SegmentedTabs';

let mockReduced = false;
// The stock mock makes a fresh shared value on every render; the real one is stable.
jest.mock('react-native-reanimated', () => {
  const { useRef } = jest.requireActual<typeof import('react')>('react');
  return {
    ...jest.requireActual('react-native-reanimated/mock'),
    useSharedValue: (init: unknown) =>
      useRef({
        value: init,
        get() {
          return this.value;
        },
        set(next: unknown) {
          this.value = next;
        },
      }).current,
  };
});
jest.mock('../motion', () => ({
  ...jest.requireActual<typeof import('../motion')>('../motion'),
  useMotion: () => ({ reduced: mockReduced, enter: 300, exit: 200, log: 220 }),
}));

const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));
const tabs = [
  { value: 'a', label: 'Daily' },
  { value: 'b', label: 'Weekly' },
  { value: 'c', label: 'Monthly' },
];

function Tabs() {
  const [value, setValue] = useState('a');
  return (
    <SegmentedTabs tabs={tabs} value={value} onChange={setValue} accessibilityLabel="Period" />
  );
}

const layout = (x: number, width = 100) => ({
  nativeEvent: { layout: { x, y: 0, width, height: 40 } },
});
async function measure(xs: number[], width = 100) {
  for (const [i, x] of xs.entries()) {
    await fireEvent(screen.getAllByRole('tab')[i], 'layout', layout(x, width));
  }
}
/** Reanimated's Jest mock reads the style at render time, so draw once more before reading it. */
const refreshed = async (view: { rerender(ui: React.ReactElement): Promise<void> | void }) =>
  view.rerender(<Tabs />);
const translateX = () => {
  const s = flat(screen.getByTestId('segment-pill').props.style);
  return { x: s.transform[0].translateX, width: s.width };
};

describe('SlidingPill', () => {
  let withTiming: jest.SpyInstance;
  beforeEach(() => {
    mockReduced = false;
    withTiming = jest.spyOn(Reanimated, 'withTiming');
  });
  afterEach(() => jest.restoreAllMocks());

  it('places the pill on the selected segment without sliding', async () => {
    const view = await renderWithProviders(<Tabs />);
    await measure([0, 108, 216]);
    await refreshed(view);
    expect(translateX()).toEqual({ x: 0, width: 100 });
    expect(withTiming).not.toHaveBeenCalled();
  });

  it('slides to a new selection', async () => {
    await renderWithProviders(<Tabs />);
    await measure([0, 108, 216]);
    await fireEvent.press(screen.getByText('Weekly'));
    expect(withTiming).toHaveBeenCalledWith(108, { duration: 180, easing: easeOut });
  });

  it('re-places without sliding when the segments resize', async () => {
    const view = await renderWithProviders(<Tabs />);
    await measure([0, 108, 216]);
    await measure([0, 140, 280], 132);
    await refreshed(view);
    expect(translateX()).toEqual({ x: 0, width: 132 });
    expect(withTiming).not.toHaveBeenCalled();
  });

  it('jumps with reduced motion', async () => {
    mockReduced = true;
    const view = await renderWithProviders(<Tabs />);
    await measure([0, 108, 216]);
    await fireEvent.press(screen.getByText('Weekly'));
    await refreshed(view);
    expect(withTiming).not.toHaveBeenCalled();
    expect(translateX().x).toBe(108);
  });

  it('lets the selected segment draw its own fill until measured', async () => {
    await renderWithProviders(<Tabs />);
    expect(screen.queryByTestId('segment-pill')).toBeNull();
    const style = flat(screen.getAllByRole('tab')[0].props.style);
    expect(style.backgroundColor).toBe(palettes.light.surface);
  });

  it('drops the segment fill once the pill is placed', async () => {
    await renderWithProviders(<Tabs />);
    await measure([0, 108, 216]);
    const style = flat(screen.getAllByRole('tab')[0].props.style);
    expect(style.backgroundColor).toBe('transparent');
    const pill = flat(screen.getByTestId('segment-pill').props.style);
    expect(pill.backgroundColor).toBe(palettes.light.surface);
    expect(pill.borderColor).toBe(palettes.light.border);
    expect(pill.borderWidth).toBe(1);
  });

  it('works in SegmentedControl too', async () => {
    const control = (
      <SegmentedControl options={tabs} value="b" onChange={jest.fn()} accessibilityLabel="Kind" />
    );
    const view = await renderWithProviders(control);
    expect(screen.queryByTestId('segment-pill')).toBeNull();
    for (const [i, x] of [0, 108, 216].entries()) {
      await act(async () => {
        fireEvent(screen.getAllByRole('radio')[i], 'layout', layout(x));
      });
    }
    await view.rerender(control);
    expect(translateX()).toEqual({ x: 108, width: 100 });
    expect(withTiming).not.toHaveBeenCalled();
  });
});
