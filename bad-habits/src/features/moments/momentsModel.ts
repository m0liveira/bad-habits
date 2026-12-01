import { compareISO, diffDays, roundForMeasure, type HabitState } from '@/domain/engine';
import type { Habit, ISODate } from '@/domain/types';
import type { Acknowledgement } from '@/state/acknowledgements';

export type PendingMoment =
  { type: 'levelUp'; level: number; target: number } | { type: 'finish' } | null;

/** What to celebrate next: the finish wins over a level-up the person has not seen yet. */
export function pendingMoment(s: HabitState, ack: Acknowledgement): PendingMoment {
  if (s.finishReached && !ack.finishSeen) return { type: 'finish' };
  // While the finish choice is open, earlier level-ups are history, not news.
  if (s.levelUpCount > ack.levelUpsSeen && !s.awaitingFinishChoice) {
    return { type: 'levelUp', level: s.levelIndex + 1, target: s.currentTarget };
  }
  return null;
}

export interface JourneySummary {
  startTarget: number;
  finalTarget: number;
  startedOn: ISODate;
  days: number;
}

/**
 * Where the person started, where they got to, and how many days it took, in the current journey.
 * `endCap` (the completion date) keeps a period that was cut short from ending in the future.
 * A phone date moved back before the journey began leaves it no periods: it reads as one day.
 */
export function journeySummary(_h: Habit, s: HabitState, endCap?: ISODate): JourneySummary {
  const finishPeriod = s.journeyPeriods.find((p) => p.event === 'finish');
  const last = s.journeyPeriods[s.journeyPeriods.length - 1];
  const periodEnd = (finishPeriod ?? last)?.range.end ?? s.startedOn;
  const capped =
    endCap && compareISO(endCap, s.startedOn) >= 0 && compareISO(endCap, periodEnd) < 0;
  const end = capped ? endCap : periodEnd;
  return {
    startTarget: s.startTarget,
    finalTarget: s.ladder[s.ladder.length - 1] ?? s.currentTarget,
    startedOn: s.startedOn,
    days: diffDays(s.startedOn, end) + 1,
  };
}

/** The next goal offered after a finish: double the current final goal (or final total). */
export function suggestedNextGoal(s: HabitState): number {
  return roundForMeasure(currentFinalGoal(s) * 2, s.measure);
}

/** The goal a level-up has to beat: the last ladder step, or the final total of a fixed habit. */
export function currentFinalGoal(s: HabitState): number {
  return s.kind === 'fixed' ? (s.finalTotal ?? s.currentTarget) : s.ladder[s.ladder.length - 1];
}
