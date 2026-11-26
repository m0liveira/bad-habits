import { FadeIn } from 'react-native-reanimated';
import { evaluate } from '@/domain/engine';
import { Staircase } from '@/features/detail/Staircase';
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
    expect(delays(spy).slice(0, 3)).toEqual([0, 60, 120]);
  });

  it('skips the stagger with reduced motion', async () => {
    mockReduced = true;
    const spy = jest.spyOn(FadeIn, 'delay');
    await renderWithProviders(<Staircase state={state} currency="EUR" animate />);
    expect(delays(spy).slice(0, 3)).toEqual([0, 0, 0]);
  });
});
