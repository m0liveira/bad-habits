import { t } from 'i18next';
import { evaluate } from '@/domain/engine';
import { initI18n } from '@/i18n';
import { dailyLogs, makeDecision, makeHabit, makeRevision } from '../../../../test/factories';
import { completedOnOf, journeyText, shelfYears, shelvedOn } from '../completedModel';

initI18n();

function countHabit(unit: string | null) {
  const habit = makeHabit({ createdOn: '2026-11-08', measure: 'count', unit });
  const state = evaluate({
    habit,
    revisions: [makeRevision({ effectiveFrom: '2026-11-08' })],
    logs: dailyLogs('2026-11-08', '2026-11-25', 30),
    decisions: [],
    today: '2026-11-26',
  });
  return { habit, state };
}

describe('journeyText', () => {
  it('names the unit once, after the final amount, for a count habit', () => {
    const { habit, state } = countHabit('pages');
    expect(journeyText(habit, state, 'EUR', t)).toMatch(/^6 → 30 pages · /);
  });

  it('keeps bare numbers for a count habit without a unit', () => {
    const { habit, state } = countHabit(null);
    expect(journeyText(habit, state, 'EUR', t)).toMatch(/^6 → 30 · /);
  });

  it('shows the latest journey', () => {
    // 6 → 30 from Nov 5, completed Feb 1; restarted at 10 of 50 on Mar 1, finished May 24.
    const habit = makeHabit({ createdOn: '2026-11-05', status: 'completed' });
    const decisions = [
      makeDecision('completed', '2027-02-01'),
      makeDecision('restored', '2027-03-01'),
      makeDecision('completed', '2027-05-26'),
    ];
    const state = evaluate({
      habit,
      revisions: [
        makeRevision({ effectiveFrom: '2026-11-05' }),
        makeRevision({ id: 'rev-2', effectiveFrom: '2027-03-01', finalGoal: 50 }),
      ],
      logs: [
        ...dailyLogs('2026-11-05', '2027-01-31', 30),
        ...dailyLogs('2027-03-01', '2027-05-25', 50),
      ],
      decisions,
      today: '2027-07-01',
    });
    expect(journeyText(habit, state, 'EUR', t, completedOnOf(decisions))).toBe(
      '10 → 50 min · Mar 1 – May 24 · 85 days',
    );
  });

  it('names a final amount of one in the singular', () => {
    const habit = makeHabit({
      createdOn: '2026-11-08',
      measure: 'count',
      unit: 'glasses',
      unitOne: 'glass',
      kind: 'cut_down',
    });
    const state = evaluate({
      habit,
      revisions: [
        makeRevision({
          effectiveFrom: '2026-11-08',
          finalGoal: null,
          startPercent: null,
          baseline: 3,
          limit: 1,
        }),
      ],
      logs: [],
      decisions: [],
      today: '2026-11-26',
    });
    expect(journeyText(habit, state, 'EUR', t)).toMatch(/ → 1 glass · /);
  });
});

describe('shelfYears', () => {
  it('groups by year, newest first', () => {
    expect(
      shelfYears([
        { id: 'a', on: '2025-03-01' },
        { id: 'b', on: '2026-01-10' },
        { id: 'c', on: '2026-06-02' },
        { id: 'd', on: '2026-06-02' },
      ]),
    ).toEqual([
      { year: 2026, ids: ['c', 'd', 'b'] },
      { year: 2025, ids: ['a'] },
    ]);
  });
});

describe('shelvedOn', () => {
  const habit = makeHabit({ createdOn: '2026-11-05' });

  it('uses the latest completion', () => {
    const decisions = [
      makeDecision('completed', '2027-02-01'),
      makeDecision('restored', '2027-03-01'),
      makeDecision('completed', '2027-05-26'),
    ];
    expect(shelvedOn(habit, decisions, 'finished')).toBe('2027-05-26');
  });

  it('uses the latest archive on the archived tab', () => {
    const decisions = [
      makeDecision('archived', '2027-01-04'),
      makeDecision('completed', '2027-02-01'),
    ];
    expect(shelvedOn(habit, decisions, 'archived')).toBe('2027-01-04');
  });

  it('falls back to the creation day', () => {
    expect(shelvedOn(habit, [], 'finished')).toBe('2026-11-05');
  });
});
