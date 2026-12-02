import { fireEvent, screen } from '@testing-library/react-native';
import { processColor, StyleSheet, useWindowDimensions } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { slidePlan, SlidingText } from '../SlidingText';

const mockMotion = { reduced: false, enter: 300, exit: 200, log: 200 };
jest.mock('../motion', () => ({ useMotion: () => mockMotion }));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 390, height: 844, scale: 2, fontScale: 1 })),
}));

const LONG = 'Read a chapter of a novel every evening before bed';
const hidden = { includeHiddenElements: true };

const layout = (testID: string, width: number) =>
  fireEvent(screen.getByTestId(testID, hidden), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width, height: 26 } },
  });
async function measured(textWidth: number, boxWidth: number) {
  await layout('sliding-box', boxWidth);
  await layout('sliding-measure', textWidth);
}
const moving = () => screen.queryByTestId('sliding-copy', hidden);

beforeEach(() => {
  mockMotion.reduced = false;
});
afterEach(() => jest.restoreAllMocks());

describe('slidePlan', () => {
  it('is null when the text fits', () => {
    expect(slidePlan({ textWidth: 100, boxWidth: 120, reducedMotion: false })).toBeNull();
    expect(slidePlan({ textWidth: 120, boxWidth: 120, reducedMotion: false })).toBeNull();
  });

  it('is null when the text is less than 1 dp too wide', () => {
    expect(slidePlan({ textWidth: 120.6, boxWidth: 120, reducedMotion: false })).toBeNull();
  });

  it('is null under reduced motion', () => {
    expect(slidePlan({ textWidth: 180, boxWidth: 120, reducedMotion: true })).toBeNull();
  });

  it('slides the overflow at 30 dp a second', () => {
    expect(slidePlan({ textWidth: 180, boxWidth: 120, reducedMotion: false })).toEqual({
      distance: 60,
      slideMs: 2000,
    });
  });

  it('never slides faster than 1200 ms', () => {
    expect(slidePlan({ textWidth: 130, boxWidth: 120, reducedMotion: false })).toEqual({
      distance: 10,
      slideMs: 1200,
    });
  });
});

describe('SlidingText', () => {
  it('reads the full name to screen readers', async () => {
    await renderWithProviders(<SlidingText accessibilityRole="header">{LONG}</SlidingText>);
    await measured(400, 120);
    // One node, though the measuring, resting and moving copies hold the same text.
    expect(screen.getAllByText(LONG)).toHaveLength(1);
    expect(screen.getAllByText(LONG, hidden)).toHaveLength(4);
    expect(screen.getByText(LONG).props.accessibilityLabel).toBe(LONG);
    expect(screen.getAllByRole('header', { name: LONG })).toHaveLength(1);
  });

  it('hides the still title while the copies show, with a colour Android does not drop', async () => {
    await renderWithProviders(<SlidingText>{LONG}</SlidingText>);
    await measured(400, 120);
    const { color } = StyleSheet.flatten(screen.getByText(LONG).props.style);
    const argb = Number(processColor(color));
    expect(argb >>> 24).toBe(0);
    // Android reads ARGB 0 ('transparent') as no colour at all and draws the text black.
    expect(argb).not.toBe(0);
  });

  it('shows one line with an ellipsis', async () => {
    await renderWithProviders(<SlidingText>{LONG}</SlidingText>);
    expect(screen.getByText(LONG).props).toMatchObject({
      numberOfLines: 1,
      ellipsizeMode: 'tail',
    });
    await measured(400, 120);
    expect(screen.getByText(LONG).props).toMatchObject({
      numberOfLines: 1,
      ellipsizeMode: 'tail',
    });
  });

  it('keeps every copy out of reach of touches and screen readers', async () => {
    await renderWithProviders(<SlidingText>{LONG}</SlidingText>);
    await measured(400, 120);
    for (const id of ['sliding-measure-space', 'sliding-rest', 'sliding-copy']) {
      expect(screen.getByTestId(id, hidden).props).toMatchObject({
        pointerEvents: 'none',
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      });
    }
  });

  it('measures the text in a space far wider than any screen', async () => {
    await renderWithProviders(<SlidingText>{LONG}</SlidingText>);
    const space = StyleSheet.flatten(
      screen.getByTestId('sliding-measure-space', hidden).props.style,
    );
    expect(space).toMatchObject({ position: 'absolute', flexDirection: 'row' });
    expect(space.width).toBeGreaterThanOrEqual(4000);
  });

  it('waits, slides there, waits and slides back', async () => {
    const delay = jest.spyOn(Reanimated, 'withDelay');
    const timing = jest.spyOn(Reanimated, 'withTiming');
    const repeat = jest.spyOn(Reanimated, 'withRepeat');
    await renderWithProviders(<SlidingText>{LONG}</SlidingText>);
    await measured(180, 120);
    expect(delay.mock.calls.map((c) => c[0])).toEqual([2000, 1500]);
    expect(timing.mock.calls.map((c) => [c[0], c[1]?.duration])).toEqual([
      [60, 2000],
      [0, 2000],
    ]);
    expect(repeat).toHaveBeenCalledTimes(1);
    expect(repeat.mock.calls[0]![1]).toBe(-1);
    expect(moving()).not.toBeNull();
  });

  it('does not slide while the box reports a width of 0', async () => {
    const repeat = jest.spyOn(Reanimated, 'withRepeat');
    await renderWithProviders(<SlidingText>{LONG}</SlidingText>);
    await measured(400, 0);
    expect(repeat).not.toHaveBeenCalled();
    expect(moving()).toBeNull();
    await layout('sliding-box', 120);
    expect(repeat).toHaveBeenCalledTimes(1);
  });

  it('never moves a name that fits', async () => {
    const repeat = jest.spyOn(Reanimated, 'withRepeat');
    await renderWithProviders(<SlidingText>Read</SlidingText>);
    await measured(60, 120);
    expect(repeat).not.toHaveBeenCalled();
    expect(moving()).toBeNull();
  });

  it('shows a name under 1 dp too wide whole, without the ellipsis', async () => {
    await renderWithProviders(<SlidingText>{LONG}</SlidingText>);
    await measured(120.6, 120);
    expect(moving()).toBeNull();
    expect(StyleSheet.flatten(screen.getByText(LONG).props.style).width).toBe(120.6);
  });

  it('does not move under reduced motion', async () => {
    mockMotion.reduced = true;
    const repeat = jest.spyOn(Reanimated, 'withRepeat');
    await renderWithProviders(<SlidingText>{LONG}</SlidingText>);
    await measured(400, 120);
    expect(repeat).not.toHaveBeenCalled();
    expect(moving()).toBeNull();
    expect(screen.getByText(LONG).props.ellipsizeMode).toBe('tail');
  });

  it('stops when the text changes, until the new text is measured', async () => {
    const cancel = jest.spyOn(Reanimated, 'cancelAnimation');
    const view = await renderWithProviders(<SlidingText>{LONG}</SlidingText>);
    await measured(400, 120);
    cancel.mockClear();
    await view.rerender(<SlidingText>Another long name</SlidingText>);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(moving()).toBeNull();
    await layout('sliding-measure', 200);
    expect(moving()).not.toBeNull();
  });

  it('follows a change of box width', async () => {
    await renderWithProviders(<SlidingText>{LONG}</SlidingText>);
    await measured(400, 120);
    expect(moving()).not.toBeNull();
    await layout('sliding-box', 500);
    expect(moving()).toBeNull();
  });

  it('measures again when the font scale changes', async () => {
    const view = await renderWithProviders(<SlidingText>{LONG}</SlidingText>);
    await measured(400, 120);
    (useWindowDimensions as jest.Mock).mockReturnValue({
      width: 390,
      height: 844,
      scale: 2,
      fontScale: 1.3,
    });
    await view.rerender(<SlidingText>{LONG}</SlidingText>);
    expect(moving()).toBeNull();
    await layout('sliding-measure', 520);
    expect(moving()).not.toBeNull();
  });

  it('stops when it unmounts', async () => {
    const cancel = jest.spyOn(Reanimated, 'cancelAnimation');
    const view = await renderWithProviders(<SlidingText>{LONG}</SlidingText>);
    await measured(400, 120);
    cancel.mockClear();
    await view.unmount();
    expect(cancel).toHaveBeenCalledTimes(1);
  });
});
