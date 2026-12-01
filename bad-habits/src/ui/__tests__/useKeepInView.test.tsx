import { act, renderHook } from '@testing-library/react-native';
import type { LayoutChangeEvent } from 'react-native';
import { scrollPlanFor, useKeepInView } from '../useKeepInView';

let mockReduced = false;
jest.mock('../motion', () => ({
  useMotion: () => ({ reduced: mockReduced, enter: 100, exit: 100, log: 100 }),
}));

const layout = (y: number, height: number) =>
  ({ nativeEvent: { layout: { x: 0, y, width: 100, height } } }) as LayoutChangeEvent;
const metrics = { viewport: 200, content: 600, offset: 0 };

describe('scrollPlanFor', () => {
  it('does nothing without a focused target or before the sheet is measured', () => {
    expect(scrollPlanFor(null, metrics)).toBeNull();
    expect(scrollPlanFor({ kind: 'end' }, { ...metrics, viewport: 0 })).toBeNull();
  });

  it('scrolls to the end only while the end is out of view', () => {
    expect(scrollPlanFor({ kind: 'end' }, metrics)).toEqual({ kind: 'end' });
    expect(scrollPlanFor({ kind: 'end' }, { ...metrics, offset: 400 })).toBeNull();
  });

  it('moves a row only as far as needed', () => {
    const row = (y: number) => ({ kind: 'row' as const, y, height: 60 });
    expect(scrollPlanFor(row(50), metrics)).toBeNull();
    expect(scrollPlanFor(row(300), metrics)).toEqual({ kind: 'to', y: 160 });
    expect(scrollPlanFor(row(100), { ...metrics, offset: 300 })).toEqual({ kind: 'to', y: 100 });
  });
});

async function setup() {
  const scroller = { scrollToEnd: jest.fn(), scrollTo: jest.fn() };
  const hook = await renderHook(() => useKeepInView());
  const keep = () => hook.result.current;
  keep().scrollProps.ref.current = scroller as never;
  const measure = async (viewport: number, content: number) => {
    await act(async () => {
      keep().scrollProps.onLayout(layout(0, viewport));
      keep().scrollProps.onContentSizeChange(100, content);
    });
  };
  return { scroller, keep, measure };
}

describe('useKeepInView', () => {
  beforeEach(() => {
    mockReduced = false;
  });

  it('does not scroll while nothing is focused', async () => {
    const { scroller, measure } = await setup();
    await measure(200, 600);
    expect(scroller.scrollToEnd).not.toHaveBeenCalled();
    expect(scroller.scrollTo).not.toHaveBeenCalled();
  });

  it('follows the end while the add field is focused: viewport change and growth', async () => {
    const { scroller, keep, measure } = await setup();
    await measure(400, 600);
    await act(async () => keep().focusEnd());
    expect(scroller.scrollToEnd).toHaveBeenCalled();
    scroller.scrollToEnd.mockClear();
    await act(async () => keep().scrollProps.onLayout(layout(0, 250))); // the keyboard shrank it
    expect(scroller.scrollToEnd).toHaveBeenCalledTimes(1);
    scroller.scrollToEnd.mockClear();
    await act(async () => keep().scrollProps.onContentSizeChange(100, 740)); // an entry was added
    expect(scroller.scrollToEnd).toHaveBeenCalledTimes(1);
    scroller.scrollToEnd.mockClear();
    await act(async () => keep().blur('end'));
    await measure(250, 900);
    expect(scroller.scrollToEnd).not.toHaveBeenCalled();
  });

  it('scrolls a focused entry row into view', async () => {
    const { scroller, keep, measure } = await setup();
    await measure(200, 600);
    await act(async () => keep().rowLayout('a')(layout(300, 60)));
    await act(async () => keep().focusRow('a'));
    expect(scroller.scrollTo).toHaveBeenCalledWith({ y: 160, animated: true });
    expect(scroller.scrollToEnd).not.toHaveBeenCalled();
  });

  it('does not scroll back to the end when focus moves from the add field to an entry', async () => {
    const { scroller, keep, measure } = await setup();
    await measure(200, 600);
    await act(async () => keep().rowLayout('a')(layout(300, 60)));
    await act(async () => keep().focusEnd());
    scroller.scrollToEnd.mockClear();
    await act(async () => keep().focusRow('a'));
    await act(async () => keep().blur('end')); // late blur of the old field
    await measure(150, 600);
    expect(scroller.scrollToEnd).not.toHaveBeenCalled();
    expect(scroller.scrollTo).toHaveBeenLastCalledWith({ y: 210, animated: true });
  });

  it('refreshes a focused row that moves, and forgets focus and position on reset', async () => {
    const { scroller, keep, measure } = await setup();
    await measure(200, 600);
    await act(async () => keep().rowLayout('a')(layout(50, 60)));
    await act(async () => keep().focusRow('a'));
    expect(scroller.scrollTo).not.toHaveBeenCalled();
    await act(async () => keep().rowLayout('a')(layout(300, 60))); // the row moved
    expect(scroller.scrollTo).toHaveBeenCalledWith({ y: 160, animated: true });
    scroller.scrollTo.mockClear();
    await act(async () =>
      keep().scrollProps.onScroll({ nativeEvent: { contentOffset: { y: 90 } } } as never),
    );
    await act(async () => keep().reset());
    await measure(200, 700);
    expect(scroller.scrollTo).not.toHaveBeenCalled();
    // The old offset (90) is gone too: a row at y 20 would be above it, but is visible from 0.
    await act(async () => keep().rowLayout('a')(layout(20, 60)));
    await act(async () => keep().focusRow('a'));
    expect(scroller.scrollTo).not.toHaveBeenCalled();
  });

  it('forgets a row that unmounts', async () => {
    const { scroller, keep, measure } = await setup();
    await measure(200, 600);
    await act(async () => keep().rowLayout('a')(layout(300, 60)));
    await act(async () => keep().rowLayout('b')(layout(400, 60)));
    await act(async () => keep().focusRow('a'));
    scroller.scrollTo.mockClear();
    await act(async () => keep().forgetRow('a'));
    // Its focus is gone with it, and a later focus on the same key has nothing to follow.
    await measure(150, 600);
    await act(async () => keep().focusRow('a'));
    expect(scroller.scrollTo).not.toHaveBeenCalled();
    // Other rows are kept.
    await act(async () => keep().focusRow('b'));
    expect(scroller.scrollTo).toHaveBeenCalledWith({ y: 310, animated: true });
  });

  it('scrolls without animation under reduced motion', async () => {
    mockReduced = true;
    const { scroller, keep, measure } = await setup();
    await measure(200, 600);
    await act(async () => keep().focusEnd());
    expect(scroller.scrollToEnd).toHaveBeenCalledWith({ animated: false });
    await act(async () => keep().rowLayout('a')(layout(300, 60)));
    await act(async () => keep().focusRow('a'));
    expect(scroller.scrollTo).toHaveBeenCalledWith({ y: 160, animated: false });
  });
});
