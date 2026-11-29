import { t } from 'i18next';
import { evaluate } from '@/domain/engine';
import { initI18n } from '@/i18n';
import { dailyLogs, makeHabit, makeRevision } from '../../../../test/factories';
import { journeyText } from '../completedModel';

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
});
