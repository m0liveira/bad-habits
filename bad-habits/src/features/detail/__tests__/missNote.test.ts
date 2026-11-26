import { t } from 'i18next';
import { evaluate } from '@/domain/engine';
import type { Habit, LogEntry, Revision } from '@/domain/types';
import { initI18n } from '@/i18n';
import { dailyLogs, makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { missNote } from '../missNote';

initI18n();
const today = '2026-11-26';

function noteFor(habit: Partial<Habit>, revision: Partial<Revision>, logs: LogEntry[]) {
  const h = makeHabit(habit);
  const state = evaluate({
    habit: h,
    revisions: [makeRevision({ effectiveFrom: h.createdOn, ...revision })],
    logs,
    decisions: [],
    today,
  });
  return missNote(state, today, t, 'EUR');
}

const fixedDaily = { finalGoal: null, startPercent: null, target: 10, endless: true };

describe('missNote', () => {
  it('shows nothing when the last closed day was good', () => {
    expect(noteFor({ createdOn: '2026-11-20' }, {}, dailyLogs('2026-11-20', '2026-11-25', 6))).toBe(
      null,
    );
  });

  it('keeps the streak wording after one missed day', () => {
    expect(noteFor({ createdOn: '2026-11-20' }, {}, dailyLogs('2026-11-20', '2026-11-24', 6))).toBe(
      'Missed yesterday. Today keeps your streak alive.',
    );
  });

  it('speaks of last week after one missed week', () => {
    const logs = [makeLog('2026-11-04', 60), makeLog('2026-11-10', 60)];
    expect(noteFor({ createdOn: '2026-11-02', period: 'week' }, { finalGoal: 300 }, logs)).toBe(
      'Missed last week. This week keeps your streak alive.',
    );
  });

  it('gives a fresh start per month after two missed months', () => {
    const logs = [makeLog('2026-08-10', 100)];
    expect(noteFor({ createdOn: '2026-08-01', period: 'month' }, { finalGoal: 500 }, logs)).toBe(
      'Fresh start on this level. One good month gets you going.',
    );
  });

  it('uses streak wording, never levels, for a fixed habit after two misses', () => {
    const note = noteFor(
      { createdOn: '2026-11-20', kind: 'fixed' },
      fixedDaily,
      dailyLogs('2026-11-20', '2026-11-23', 10),
    );
    expect(note).toBe('Fresh start. One good day starts a new streak.');
  });

  it('keeps the streak wording for a fixed habit after one miss', () => {
    const note = noteFor(
      { createdOn: '2026-11-20', kind: 'fixed' },
      fixedDaily,
      dailyLogs('2026-11-20', '2026-11-24', 10),
    );
    expect(note).toBe('Missed yesterday. Today keeps your streak alive.');
  });

  it('names the new target after a level drop', () => {
    // 14 good days level up to 12 min on Nov 18; four more good days; three misses drop back.
    const note = noteFor(
      { createdOn: '2026-11-05' },
      {},
      dailyLogs('2026-11-05', '2026-11-22', 30),
    );
    expect(note).toBe('Stepping back to 6 min for now. Small steps still count.');
  });

  it('gives a fresh start, not streak wording, after three misses at the first level', () => {
    const note = noteFor({ createdOn: '2026-11-20' }, {}, dailyLogs('2026-11-20', '2026-11-22', 6));
    expect(note).toBe('Fresh start on this level. One good day gets you going.');
  });
});
