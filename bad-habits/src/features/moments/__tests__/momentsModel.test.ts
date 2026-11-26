import { evaluate } from '@/domain/engine';
import { noAcknowledgement } from '@/state/acknowledgements';
import { dailyLogs, makeHabit, makeRevision } from '../../../../test/factories';
import { journeySummary, pendingMoment, suggestedNextGoal } from '../momentsModel';

const habit = makeHabit({ id: 'read', createdOn: '2026-11-05' });
const revision = makeRevision({ habitId: 'read', effectiveFrom: '2026-11-05', finalGoal: 30 });

function stateOn(today: string, through: string) {
  return evaluate({
    habit,
    revisions: [revision],
    logs: dailyLogs('2026-11-05', through, 30, 'read'),
    decisions: [],
    today,
  });
}

describe('pendingMoment', () => {
  const leveled = stateOn('2026-11-20', '2026-11-19');
  it('offers the level-up the person has not seen', () => {
    expect(leveled.levelUpCount).toBe(1);
    expect(pendingMoment(leveled, noAcknowledgement)).toEqual({
      type: 'levelUp',
      level: leveled.levelIndex + 1,
      target: leveled.currentTarget,
    });
  });
  it('returns null once seen', () => {
    expect(pendingMoment(leveled, { levelUpsSeen: 1, finishSeen: false })).toBeNull();
  });
  it('lets the finish win over a level-up', () => {
    const done = stateOn('2027-02-15', '2027-02-14');
    expect(done.finishReached).toBe(true);
    expect(done.levelUpCount).toBeGreaterThan(0);
    expect(pendingMoment(done, { levelUpsSeen: 0, finishSeen: false })).toEqual({ type: 'finish' });
    // Seen the finish but not the earlier level-ups: they are not news while the choice is open.
    expect(pendingMoment(done, { levelUpsSeen: 0, finishSeen: true })).toBeNull();
  });
});

describe('journeySummary and suggestedNextGoal', () => {
  const done = stateOn('2027-02-15', '2027-02-14');
  it('counts the days to the finish period end', () => {
    const summary = journeySummary(habit, done);
    expect(summary.startTarget).toBe(6);
    expect(summary.finalTarget).toBe(30);
    expect(summary.startedOn).toBe('2026-11-05');
    expect(summary.days).toBe(84);
  });
  it('stops at the completion date when a weekly habit never finished', () => {
    const weekly = makeHabit({
      id: 'w',
      period: 'week',
      measure: 'count',
      createdOn: '2026-11-02',
    });
    const state = evaluate({
      habit: weekly,
      revisions: [makeRevision({ habitId: 'w', finalGoal: 5, effectiveFrom: '2026-11-02' })],
      logs: [],
      decisions: [],
      today: '2026-12-10',
    });
    expect(journeySummary(weekly, state, '2026-11-26').days).toBe(25);
    expect(journeySummary(weekly, state).days).toBeGreaterThan(25);
  });
  it('suggests double the final goal', () => {
    expect(suggestedNextGoal(done)).toBe(60);
  });
});
