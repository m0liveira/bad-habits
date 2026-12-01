import { t } from 'i18next';
import { evaluate } from '@/domain/engine';
import type { Habit, LogEntry, Revision } from '@/domain/types';
import { initI18n } from '@/i18n';
import {
  dailyLogs,
  makeDecision,
  makeHabit,
  makeLog,
  makeRevision,
} from '../../../../test/factories';
import { nextLevelSentence } from '../nextLevel';

initI18n();
const TODAY = '2026-11-26';

function stateFor(habit: Partial<Habit>, revision: Partial<Revision>, logs: LogEntry[]) {
  const h = makeHabit(habit);
  return evaluate({
    habit: h,
    revisions: [makeRevision({ effectiveFrom: h.createdOn, ...revision })],
    logs,
    decisions: [],
    today: TODAY,
  });
}

// Ladder 6, 12, 18, 24, 30 min. Good Nov 8-25: the 14th good day (Nov 21) levels up, four follow.
const read4of14 = stateFor(
  { createdOn: '2026-11-08' },
  {},
  dailyLogs('2026-11-08', '2026-11-25', 30),
);
// Good Nov 7-24 (level up on Nov 20, four more), then Nov 25 missed.
const readMissUsed = stateFor(
  { createdOn: '2026-11-07' },
  {},
  dailyLogs('2026-11-07', '2026-11-24', 30),
);
// One level only (start at 100%), five good days so far.
const readLastLevel = stateFor(
  { createdOn: '2026-11-21' },
  { startPercent: 100 },
  dailyLogs('2026-11-21', '2026-11-25', 30),
);

describe('nextLevelSentence', () => {
  it('explains what the next good days earn', () => {
    expect(nextLevelSentence(read4of14, TODAY, t, 'EUR')).toBe(
      "10 more good days and you move up to 18 min. Missing one day won't reset this.",
    );
  });

  it('folds a used miss into the sentence', () => {
    expect(nextLevelSentence(readMissUsed, TODAY, t, 'EUR')).toBe(
      'Miss used, today counts. 10 more good days to 18 min.',
    );
  });

  it('talks about finishing on the last level', () => {
    expect(nextLevelSentence(readLastLevel, TODAY, t, 'EUR')).toBe(
      '23 more good days and you finish.',
    );
  });

  it('finishes after a used miss too', () => {
    const state = stateFor(
      { createdOn: '2026-11-21' },
      { startPercent: 100 },
      dailyLogs('2026-11-21', '2026-11-24', 30),
    );
    expect(nextLevelSentence(state, TODAY, t, 'EUR')).toBe(
      'Miss used, today counts. 24 more good days to finish.',
    );
  });

  it('uses the singular for the last good period', () => {
    // Good Nov 13-25 is 13 of 14 at the first level.
    const state = stateFor(
      { createdOn: '2026-11-13' },
      {},
      dailyLogs('2026-11-13', '2026-11-25', 30),
    );
    expect(nextLevelSentence(state, TODAY, t, 'EUR')).toBe(
      "1 more good day and you move up to 12 min. Missing one day won't reset this.",
    );
  });

  it('speaks in weeks for a weekly habit after a missed week', () => {
    const logs = [makeLog('2026-11-04', 60), makeLog('2026-11-10', 60)];
    const state = stateFor({ createdOn: '2026-11-02', period: 'week' }, { finalGoal: 300 }, logs);
    expect(nextLevelSentence(state, TODAY, t, 'EUR')).toBe(
      'Miss used, this week counts. 2 more good weeks to 120 min.',
    );
  });

  it('says the limit steps down for a cut-down habit', () => {
    // Ladder 8, 6, 4, 2, 0 drinks; Nov 22-25 at zero are four good days at the first level.
    const state = stateFor(
      { createdOn: '2026-11-22', kind: 'cut_down', measure: 'count', name: 'Drinks' },
      { finalGoal: null, startPercent: null, baseline: 10, limit: 0 },
      [],
    );
    expect(nextLevelSentence(state, TODAY, t, 'EUR')).toBe(
      "10 more good days and your limit steps down to 6. Missing one day won't reset this.",
    );
  });

  it('uses the level-drop and reset wording when those just happened', () => {
    // 14 good days level up on Nov 18; four more good days; three misses drop back.
    const dropped = stateFor(
      { createdOn: '2026-11-05' },
      {},
      dailyLogs('2026-11-05', '2026-11-22', 30),
    );
    expect(nextLevelSentence(dropped, TODAY, t, 'EUR')).toBe(
      'Stepping back to 6 min for now. Small steps still count.',
    );
    const reset = stateFor(
      { createdOn: '2026-11-05' },
      {},
      dailyLogs('2026-11-05', '2026-11-23', 30),
    );
    expect(nextLevelSentence(reset, TODAY, t, 'EUR')).toBe(
      'Fresh start on this level. One good day gets you going.',
    );
  });

  it('gives a fresh start per month after two missed months', () => {
    const state = stateFor({ createdOn: '2026-08-01', period: 'month' }, { finalGoal: 500 }, [
      makeLog('2026-08-10', 100),
    ]);
    expect(nextLevelSentence(state, TODAY, t, 'EUR')).toBe(
      'Fresh start on this level. One good month gets you going.',
    );
  });

  it('gives a fresh start, not a drop, after three misses at the first level', () => {
    const state = stateFor(
      { createdOn: '2026-11-20' },
      {},
      dailyLogs('2026-11-20', '2026-11-22', 6),
    );
    expect(nextLevelSentence(state, TODAY, t, 'EUR')).toBe(
      'Fresh start on this level. One good day gets you going.',
    );
  });

  describe('after a restart', () => {
    /** Good Nov 1–9 and missed Nov 10, completed Nov 11, restarted on `restartedOn`. */
    const restarted = (restartedOn: string, logs: LogEntry[] = []) =>
      evaluate({
        habit: makeHabit(),
        revisions: [makeRevision()],
        logs: [...dailyLogs('2026-11-01', '2026-11-09', 30), ...logs],
        decisions: [makeDecision('completed', '2026-11-11'), makeDecision('restored', restartedOn)],
        today: TODAY,
      });

    it('a miss from before the restart is not a used miss', () => {
      expect(nextLevelSentence(restarted(TODAY), TODAY, t, 'EUR')).toBe(
        "14 more good days and you move up to 12 min. Missing one day won't reset this.",
      );
    });

    it('the first miss after the restart is a used miss, not a reset', () => {
      const state = restarted('2026-11-24'); // the 24th is the warm-up, the 25th is missed
      expect(state.consecutiveMisses).toBe(1);
      expect(nextLevelSentence(state, TODAY, t, 'EUR')).toBe(
        'Miss used, today counts. 14 more good days to 12 min.',
      );
    });
  });

  it('names the unit of a count habit', () => {
    const pages = stateFor(
      { createdOn: '2026-11-08', measure: 'count', unit: 'pages' },
      {},
      dailyLogs('2026-11-08', '2026-11-25', 30),
    );
    expect(nextLevelSentence(pages, TODAY, t, 'EUR', 'pages')).toBe(
      "10 more good days and you move up to 18 pages. Missing one day won't reset this.",
    );
  });

  it('names a limit of one in the singular', () => {
    const wine = stateFor(
      {
        kind: 'cut_down',
        measure: 'count',
        unit: 'glasses',
        unitOne: 'glass',
        createdOn: TODAY,
      },
      { finalGoal: null, startPercent: null, baseline: 3, limit: 1 },
      [],
    );
    expect(wine.ladder[wine.levelIndex + 1]).toBe(1);
    expect(nextLevelSentence(wine, TODAY, t, 'EUR', 'glasses', 'glass')).toMatch(/\b1 glass\b/);
    expect(nextLevelSentence(wine, TODAY, t, 'EUR', 'drinks')).toMatch(/\b1 drink\b/);
  });
});
