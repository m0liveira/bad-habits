import { FINISH_THRESHOLD, LEVEL_UP_THRESHOLD } from '../constants';
import type { Kind, Period } from '../types';
import type { PeriodResult } from './periodResults';

export type LevelEvent = 'level_up' | 'level_down' | 'counter_reset' | 'finish';

export interface ProgressState {
  levelIndex: number;
  counter: number;
  consecutiveMisses: number;
  finishReached: boolean;
}

export const initialProgress: ProgressState = {
  levelIndex: 0,
  counter: 0,
  consecutiveMisses: 0,
  finishReached: false,
};

/** Good periods needed at this level: level-up threshold, or finish threshold at the last level. */
export function counterGoal(levelIndex: number, ladderLength: number, period: Period): number {
  return levelIndex >= ladderLength - 1 ? FINISH_THRESHOLD[period] : LEVEL_UP_THRESHOLD[period];
}

/**
 * Advances progression by one judged period. Only `good` and `miss` change state.
 * Two consecutive misses reset the counter; a third drops one level (never below 0;
 * at level 0 nothing dropped, so no event is emitted). `finish` fires once, when the
 * counter reaches the goal at the last level (>= so a counter kept across a revision cannot get stuck); `finishReached` is never reset here.
 */
export function stepProgress(
  s: ProgressState,
  result: PeriodResult,
  ctx: { ladderLength: number; period: Period },
): { state: ProgressState; event: LevelEvent | null } {
  if (result === 'good') {
    const counter = s.counter + 1;
    const isLast = s.levelIndex >= ctx.ladderLength - 1;
    if (counter >= counterGoal(s.levelIndex, ctx.ladderLength, ctx.period)) {
      if (!isLast) {
        return {
          state: { ...s, levelIndex: s.levelIndex + 1, counter: 0, consecutiveMisses: 0 },
          event: 'level_up',
        };
      }
      if (!s.finishReached) {
        return {
          state: { ...s, counter, consecutiveMisses: 0, finishReached: true },
          event: 'finish',
        };
      }
    }
    return { state: { ...s, counter, consecutiveMisses: 0 }, event: null };
  }
  if (result === 'miss') {
    const misses = s.consecutiveMisses + 1;
    if (misses === 2) {
      return { state: { ...s, counter: 0, consecutiveMisses: 2 }, event: 'counter_reset' };
    }
    if (misses >= 3) {
      const levelIndex = Math.max(0, s.levelIndex - 1);
      return {
        state: { ...s, levelIndex, counter: 0, consecutiveMisses: 0 },
        event: levelIndex < s.levelIndex ? 'level_down' : null,
      };
    }
    return { state: { ...s, consecutiveMisses: misses }, event: null };
  }
  return { state: s, event: null };
}

/**
 * Maps the previous target onto a revised ladder and returns the new level index.
 * build_up: highest level whose target is at most prevTarget; cut_down: highest level
 * whose target is at least prevTarget (hardest not harder than before); else 0.
 */
export function mapLevelOnRevision(prevTarget: number, newLadder: number[], kind: Kind): number {
  if (kind === 'fixed') return 0;
  let found = 0;
  newLadder.forEach((target, i) => {
    if (kind === 'build_up' ? target <= prevTarget : target >= prevTarget) found = i;
  });
  return found;
}
