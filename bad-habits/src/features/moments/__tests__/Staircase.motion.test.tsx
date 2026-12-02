import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { FadeIn } from 'react-native-reanimated';
import { evaluate } from '@/domain/engine';
import { POP_SCALE, POP_SPRING, Staircase, staircaseFillMs } from '@/features/detail/Staircase';
import { dailyLogs, makeHabit, makeRevision } from '../../../../test/factories';
import { renderWithProviders } from '../../../../test/renderWithProviders';

let mockReduced = false;
jest.mock('@/ui/motion', () => ({
  useMotion: () => ({
    reduced: mockReduced,
    enter: mockReduced ? 120 : 300,
    exit: 200,
    log: 220,
  }),
}));

const state = evaluate({
  habit: makeHabit({ id: 'h', createdOn: '2026-11-05' }),
  revisions: [makeRevision({ habitId: 'h', effectiveFrom: '2026-11-05', finalGoal: 30 })],
  logs: dailyLogs('2026-11-05', '2026-11-30', 30, 'h'),
  decisions: [],
  today: '2026-12-01',
});

/** The delay each step asked for, read from calls to FadeIn.delay (the mock keeps no state). */
const delays = (spy: jest.SpyInstance): number[] => spy.mock.calls.map((c) => c[0]);

describe('Staircase animation', () => {
  afterEach(() => jest.restoreAllMocks());

  it('staggers the steps by 60ms', async () => {
    mockReduced = false;
    const spy = jest.spyOn(FadeIn, 'delay');
    await renderWithProviders(<Staircase state={state} currency="EUR" animate />);
    // Render order: each bar asks for its delay, and the current step's dot asks for the same
    // delay right after its bar.
    const expected: number[] = [];
    state.ladder.forEach((_t, i) => {
      const d = Math.min(i * 60, 900 - 300);
      expected.push(d);
      if (i === state.levelIndex) expected.push(d);
    });
    expect(delays(spy).slice(0, expected.length)).toEqual(expected);
  });

  it('gives the dot the same entrance delay as its bar', async () => {
    mockReduced = false;
    const spy = jest.spyOn(FadeIn, 'delay');
    await renderWithProviders(<Staircase state={state} currency="EUR" animate />);
    expect(screen.getByTestId('step-dot')).toBeTruthy();
    // Each bar asks for its delay once, and the current step's dot asks for the same delay right
    // after its bar (the calls run in render order: bar 0..k, then the dot, then the rest).
    const k = state.levelIndex;
    const barDelay = Math.min(k * 60, 900 - 300);
    expect(delays(spy)).toHaveLength(state.ladder.length + 1);
    expect(delays(spy)[k]).toBe(barDelay);
    expect(delays(spy)[k + 1]).toBe(barDelay);
  });

  it('skips the stagger with reduced motion', async () => {
    mockReduced = true;
    const spy = jest.spyOn(FadeIn, 'delay');
    await renderWithProviders(<Staircase state={state} currency="EUR" animate />);
    expect(delays(spy).slice(0, 3)).toEqual([0, 0, 0]);
  });

  it('computes when the fill ends', () => {
    expect(staircaseFillMs(5, 300)).toBe(540);
    expect(staircaseFillMs(20, 300)).toBe(900);
  });

  describe('pop', () => {
    const cutDown = evaluate({
      habit: makeHabit({ id: 'c', kind: 'cut_down', measure: 'count', createdOn: '2026-11-05' }),
      revisions: [
        makeRevision({
          habitId: 'c',
          effectiveFrom: '2026-11-05',
          finalGoal: null,
          baseline: 10,
          limit: 2,
        }),
      ],
      logs: dailyLogs('2026-11-05', '2026-11-30', 2, 'c'),
      decisions: [],
      today: '2026-12-01',
    });

    it.each([
      ['build-up', state],
      ['cut-down', cutDown],
    ])('pops the current step once the fill ends (%s)', async (_n, s) => {
      mockReduced = false;
      const delay = jest.spyOn(Reanimated, 'withDelay');
      const sequence = jest.spyOn(Reanimated, 'withSequence');
      const spring = jest.spyOn(Reanimated, 'withSpring');
      await renderWithProviders(<Staircase state={s} currency="EUR" animate pop />);
      expect(delay).toHaveBeenCalledTimes(1);
      expect(delay.mock.calls[0][0]).toBe(staircaseFillMs(s.ladder.length, 300));
      expect(sequence).toHaveBeenCalledTimes(1);
      expect(spring.mock.calls).toEqual([
        [POP_SCALE, POP_SPRING],
        [1, POP_SPRING],
      ]);
      expect(screen.getByTestId(`step-${s.levelIndex}`)).toBeTruthy();
    });

    it('pops upward from the base', async () => {
      mockReduced = false;
      await renderWithProviders(<Staircase state={state} currency="EUR" animate pop />);
      const bar = StyleSheet.flatten(screen.getByTestId(`step-${state.levelIndex}`).props.style);
      expect(bar.transformOrigin).toBe('bottom');
      expect(bar.transform).toEqual([{ scaleY: 1 }]);
    });

    it('has the agreed spring', () => {
      expect(POP_SPRING).toEqual({ damping: 14, stiffness: 220 });
      expect(POP_SCALE).toBe(1.06);
    });

    it('does not pop without pop or with reduced motion', async () => {
      const delay = jest.spyOn(Reanimated, 'withDelay');
      mockReduced = false;
      await renderWithProviders(<Staircase state={state} currency="EUR" animate />);
      mockReduced = true;
      await renderWithProviders(<Staircase state={state} currency="EUR" animate pop />);
      mockReduced = false;
      await renderWithProviders(<Staircase state={state} currency="EUR" pop />);
      expect(delay).not.toHaveBeenCalled();
    });
  });
});
