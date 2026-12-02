/** @jest-environment node */
import { t } from 'i18next';
import { parseBackup, snapshot } from '@/backup/backupFile';
import { MOCK_ID_PREFIX } from '@/backup/mockIds';
import { createRepository, type HabitBundle } from '@/data/repository';
import { addDays, dayOfWeek, evaluate, parseISO, periodRangeFor } from '@/domain/engine';
import { statusWindows } from '@/domain/engine/periodResults';
import { allowedMeasures, emptyDraft, PERIODS, validateDraft } from '@/domain/habitForm';
import { HABIT_ICON_KEYS, isHabitIcon, UNKNOWN_ICON } from '@/domain/icons';
import { buildRecap, recapYears } from '@/domain/recap';
import type { ISODate, Kind, Weekday } from '@/domain/types';
import { completedOnOf, shelfYears, shelvedOn } from '@/features/completed/completedModel';
import { totalModel } from '@/features/detail/totalModel';
import { toCardModel } from '@/features/home/homeModel';
import { pendingMoment } from '@/features/moments/momentsModel';
import { recapCards } from '@/features/recap/recapModel';
import { recapInputs } from '@/features/recap/useRecap';
import { initI18n } from '@/i18n';
import { todayISO } from '@/lib/clock';
import { ackKey, noAcknowledgement, type Acknowledgement } from '@/state/acknowledgements';
import { createTestDb } from '../../../test/testDb';
import { mockBackup } from '../mockData';

initI18n();

const DAYS: ISODate[] = [
  '2026-12-01',
  '2027-01-01',
  '2027-01-14',
  '2028-02-29',
  ...Array.from({ length: 6 }, (_, i) => addDays('2026-12-26', i)),
  ...Array.from({ length: 7 }, (_, i) => addDays('2026-06-01', i)),
  // A Sunday that also ends its month.
  '2026-05-31',
];
const WEEK_STARTS: Weekday[] = [1, 0];
const CASES = DAYS.flatMap((today) => WEEK_STARTS.map((weekStart) => ({ today, weekStart })));

const phoneSettings = (weekStart: Weekday): Record<string, unknown> => ({
  'settings.currency': 'BRL',
  'settings.weekStart': weekStart,
  'settings.theme': 'dark',
  'settings.eveningCheck': { enabled: false, time: '20:15' },
});

/** The mockup data of a day, as the app would read it back. */
function load(today: ISODate, weekStart: Weekday) {
  const file = mockBackup(today, phoneSettings(weekStart));
  const { data } = file;
  const bundles: HabitBundle[] = data.habits.map((habit) => ({
    habit,
    revisions: data.revisions.filter((r) => r.habitId === habit.id),
    logs: data.logs.filter((l) => l.habitId === habit.id),
    decisions: data.decisions.filter((d) => d.habitId === habit.id),
    reminder: data.reminders.find((r) => r.habitId === habit.id) ?? null,
  }));
  const habits = bundles.map((b) => {
    const state = evaluate({ ...b, today });
    const revision = b.revisions.reduce((a, r) => (r.effectiveFrom > a.effectiveFrom ? r : a));
    const ack = (data.settings[ackKey(b.habit.id)] as Acknowledgement) ?? noAcknowledgement;
    return {
      ...b,
      state,
      revision,
      ack,
      card: toCardModel(b.habit, state, revision, t, 'EUR'),
      moment: pendingMoment(state, ack),
    };
  });
  const active = habits.filter((h) => h.habit.status === 'active');
  const inputs = recapInputs(Object.fromEntries(bundles.map((b) => [b.habit.id, b])), today);
  return { file, data, habits, active, inputs };
}

const cache = new Map<string, ReturnType<typeof load>>();
function mockOf(today: ISODate, weekStart: Weekday) {
  const key = `${today}/${weekStart}`;
  const found = cache.get(key) ?? load(today, weekStart);
  cache.set(key, found);
  return found;
}

// The week's first day changes neither of the next two.
it.each(DAYS)('the same day gives the same data: %s', (today) => {
  expect(mockBackup(today, phoneSettings(1))).toEqual(mockOf(today, 1).file);
});

describe.each(['2026-12-01', '2027-01-01', '2028-02-29'])('stored on %s', (today) => {
  it('loads through replaceAll', () => {
    const { file, data } = mockOf(today, 1);
    const repo = createRepository(createTestDb());
    repo.replaceAll(data);
    const stored = snapshot(repo, new Date(file.exportedAt)).data;
    const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
    for (const rows of ['habits', 'revisions', 'logs', 'decisions'] as const) {
      expect([...stored[rows]].sort(byId)).toEqual([...data[rows]].sort(byId));
    }
    expect(stored.settings).toEqual(data.settings);
    const byHabit = (a: { habitId: string }, b: { habitId: string }) =>
      a.habitId.localeCompare(b.habitId);
    expect([...stored.reminders].sort(byHabit)).toEqual([...data.reminders].sort(byHabit));
  });
});

describe.each(CASES)('mockup data on $today, weeks from day $weekStart', (c) => {
  const { today } = c;
  const mock = () => mockOf(today, c.weekStart);
  const year = parseISO(today).y;

  it('is a valid backup', () => {
    expect(parseBackup(JSON.stringify(mock().file), today).ok).toBe(true);
  });

  it('nothing is dated after today or before its habit', () => {
    expect(todayISO(new Date(mock().file.exportedAt)) <= today).toBe(true);
    for (const { habit, logs, revisions, decisions } of mock().habits) {
      expect(habit.createdOn <= today).toBe(true);
      const windows = statusWindows(decisions);
      const last = windows.completedOn ?? today;
      // Nobody logs a habit that is put away: between archive or completion and the return.
      const away = (d: ISODate) =>
        windows.archived.some((w) => d > w.from && (w.to === null || d < w.to));
      const wrong = logs.filter(
        (l) =>
          l.date < habit.createdOn ||
          l.date > last ||
          away(l.date) ||
          todayISO(new Date(l.createdAt)) !== l.date,
      );
      expect([habit.name, wrong]).toEqual([habit.name, []]);
      for (const d of [...decisions.map((x) => x.at), ...revisions.map((r) => r.effectiveFrom)]) {
        expect(d >= habit.createdOn && d <= today).toBe(true);
      }
    }
  });

  it('holds histories the app itself could have written', () => {
    for (const h of mock().habits) {
      const { habit, revisions, decisions } = h;
      // Decisions are numbered in the order they were made, and end at the habit's status.
      const bySeq = [...decisions].sort((a, b) => a.seq - b.seq);
      expect(bySeq.map((d) => d.seq)).toEqual(bySeq.map((_, i) => i + 1));
      expect([...bySeq].sort((a, b) => a.at.localeCompare(b.at))).toEqual(bySeq);
      const status = { completed: 'completed', archived: 'archived', restored: 'active' } as const;
      const last = bySeq.reduce<string>((s, d) => status[d.type as keyof typeof status] ?? s, '');
      expect(habit.status).toBe(last || 'active');
      // A choice was made while the habit was waiting for one, and wrote what the store writes.
      for (const [i, d] of bySeq.entries()) {
        if (d.type !== 'level_up_goal' && d.type !== 'keep_guarding') continue;
        const before = evaluate({
          habit: { ...habit, status: 'active' },
          // The revision the choice wrote starts in the period the choice was made in.
          revisions: revisions.filter(
            (r) => r.effectiveFrom < periodRangeFor(d.at, habit.period, habit.weekStart).start,
          ),
          logs: h.logs.filter((l) => l.date < d.at),
          decisions: bySeq.slice(0, i),
          today: d.at,
        });
        expect([habit.name, d.at, before.awaitingFinishChoice]).toEqual([habit.name, d.at, true]);
        if (d.type === 'keep_guarding') continue;
        const start = periodRangeFor(d.at, habit.period, habit.weekStart).start;
        expect(revisions.find((r) => r.effectiveFrom === start)).toMatchObject({
          startTarget: before.currentTarget,
          finalGoal: d.payload?.newFinalGoal,
        });
      }
      // Other revisions: the first day's, and one at the start of a restart's period.
      const starts = [
        habit.createdOn,
        ...statusWindows(decisions).restartedOn.map(
          (d) => periodRangeFor(d, habit.period, habit.weekStart).start,
        ),
        ...decisions
          .filter((d) => d.type === 'level_up_goal')
          .map((d) => periodRangeFor(d.at, habit.period, habit.weekStart).start),
      ];
      expect(revisions.map((r) => r.effectiveFrom).sort()).toEqual(starts.sort());
    }
  });

  it('holds only what the form accepts', () => {
    for (const { habit, logs, revision, reminder } of mock().habits) {
      const errors = validateDraft({
        ...emptyDraft,
        name: habit.name,
        icon: habit.icon,
        unit: habit.unit ?? '',
        unitOne: habit.unitOne ?? '',
        kind: habit.kind,
        measure: habit.measure,
        period: habit.period,
        finalGoal: revision.finalGoal ?? undefined,
        startPercent: revision.startPercent ?? undefined,
        baseline: revision.baseline ?? undefined,
        limit: revision.limit ?? undefined,
        target: revision.target ?? undefined,
        endless: revision.endless,
        finalTotal: revision.finalTotal ?? undefined,
        reminder: { ...emptyDraft.reminder, ...reminder, whenWhere: reminder?.whenWhere ?? '' },
      });
      expect([habit.name, errors]).toEqual([habit.name, {}]);
      expect(isHabitIcon(habit.icon)).toBe(true);
      expect(habit.name).not.toMatch(/seed|mock|test/i);
      expect(habit.weekStart).toBe(c.weekStart);
      // Yes/no is marked once in its period.
      if (habit.measure === 'check') {
        const marked = logs.map((l) => periodRangeFor(l.date, habit.period, habit.weekStart).start);
        expect(new Set(marked).size).toBe(marked.length);
      }
    }
  });

  it('Coffee is mostly two cups a day, sometimes one, rarely three, and two yesterday', () => {
    const coffee = mock().active.find((h) => h.habit.name === 'Coffee')!;
    const on = (date: ISODate) => coffee.logs.filter((l) => l.date === date).map((l) => l.value);
    expect(on(addDays(today, -1))).toEqual([1, 1]);

    const days = coffee.state.periods.filter((p) => p.range.end < today && p.target === 2);
    expect(days.length).toBeGreaterThan(300);
    const share = (cups: number) => days.filter((p) => p.total === cups).length / days.length;
    expect(share(2)).toBeGreaterThan(0.55);
    expect(share(1)).toBeGreaterThan(0.1);
    expect(share(3)).toBeGreaterThan(0.01);
    expect(share(3)).toBeLessThan(0.15);
    expect(share(1) + share(2) + share(3)).toBeCloseTo(1);
  });

  it('stays under 6,000 logs', () => {
    expect(mock().data.logs.length).toBeGreaterThan(1000);
    expect(mock().data.logs.length).toBeLessThanOrEqual(6000);
  });

  it('ids are unique and every habit is a mock', () => {
    const { data } = mock();
    for (const rows of [data.habits, data.revisions, data.logs, data.decisions]) {
      const ids = rows.map((r) => r.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(data.habits.every((h) => h.id.startsWith(MOCK_ID_PREFIX))).toBe(true);
    const names = data.habits.map((h) => h.name);
    expect(new Set(names).size).toBe(names.length);
    const orders = data.habits.map((h) => h.sortOrder);
    expect(new Set(orders).size).toBe(orders.length);
  });

  it('keeps the settings it was given, and acknowledges only mock habits', () => {
    const { data } = mock();
    expect(data.settings).toMatchObject(phoneSettings(c.weekStart));
    const ids = new Set(data.habits.map((h) => h.id));
    for (const key of Object.keys(data.settings)) {
      expect(key.startsWith('settings.') || ids.has(key.slice('ack.'.length))).toBe(true);
    }
  });

  describe('covers every state', () => {
    const some = (found: unknown) => expect(found).toBeTruthy();

    it('every kind with every period and every measure the form allows', () => {
      const { active } = mock();
      const pairs = (of: 'period' | 'measure') =>
        new Set(active.map((h) => `${h.habit.kind}/${h.habit[of]}`));
      for (const kind of ['build_up', 'cut_down', 'fixed'] as Kind[]) {
        for (const period of PERIODS) expect(pairs('period')).toContain(`${kind}/${period}`);
        for (const measure of allowedMeasures(kind)) {
          expect(pairs('measure')).toContain(`${kind}/${measure}`);
        }
      }
    });

    it('a warm-up', () => {
      // Possible every day: the day a paused daily habit comes back is one.
      some(mock().active.find((h) => h.state.current?.result === 'warmup'));
    });

    it('on pace and not done yet', () => {
      const onPace = mock().active.find(
        (h) =>
          h.habit.kind !== 'cut_down' &&
          h.habit.period !== 'day' &&
          h.card.bar.tone === 'onPace' &&
          !h.card.done &&
          (h.state.current?.total ?? 0) > 0,
      );
      // On the last day of both the week and the month the pace is the whole target, so on pace
      // and done are the same; a daily habit has no pace to keep.
      const endsWeek = dayOfWeek(addDays(today, 1)) === c.weekStart;
      const endsMonth = parseISO(addDays(today, 1)).d === 1;
      if (endsWeek && endsMonth) expect(onPace).toBeUndefined();
      else some(onPace);
    });

    it('behind', () => {
      // Possible every day: with nothing logged, the first day of a week or month is behind too.
      some(mock().active.find((h) => h.card.bar.tone === 'behind'));
    });

    it('done, over the limit, within the limit and missed', () => {
      const { active } = mock();
      some(active.find((h) => h.card.done && h.habit.period === 'day'));
      some(active.find((h) => h.card.bar.tone === 'over'));
      some(
        active.find(
          (h) =>
            h.habit.kind === 'cut_down' &&
            h.card.bar.tone === 'onPace' &&
            (h.state.current?.total ?? 0) > 0,
        ),
      );
      some(active.find((h) => h.state.lastClosedResult === 'miss'));
    });

    it('one level-up not seen yet, and no other', () => {
      const fresh = mock().active.filter((h) => h.moment?.type === 'levelUp');
      expect(fresh).toHaveLength(1);
      const closed = fresh[0].state.periods.filter((p) => p.range.end < today);
      expect(closed[closed.length - 1].event).toBe('level_up');
      // Others levelled up in the past and have seen it.
      some(mock().active.find((h) => h.ack.levelUpsSeen > 1 && h.moment === null));
    });

    it('three finishes waiting for a choice: build up, cut down and until', () => {
      const waiting = mock().active.filter((h) => h.card.finishBanner);
      expect(waiting.map((h) => h.habit.kind).sort()).toEqual(['build_up', 'cut_down', 'fixed']);
      expect(waiting.every((h) => h.moment?.type === 'finish')).toBe(true);
      expect(waiting.find((h) => h.habit.kind === 'fixed')?.state.finalTotal).toBeGreaterThan(0);
      // No celebration is left open anywhere else.
      const open = mock().habits.filter((h) => h.moment?.type === 'finish');
      expect(open).toHaveLength(3);
    });

    it('finishes answered: a higher goal, and a limit being guarded', () => {
      const { active } = mock();
      for (const type of ['level_up_goal', 'keep_guarding']) {
        some(active.find((h) => h.decisions.some((d) => d.type === type)));
      }
      some(active.find((h) => h.habit.kind === 'cut_down' && h.state.finishReached && !h.moment));
    });

    it('a paused habit that came back, with a skipped gap', () => {
      const paused = mock().active.find((h) => {
        const windows = statusWindows(h.decisions);
        return windows.restoredOn.length > 0 && windows.restartedOn.length === 0;
      });
      const results = paused?.state.periods.map((p) => p.result) ?? [];
      expect(results.filter((r) => r === 'skipped').length).toBeGreaterThanOrEqual(7);
      expect(results).toContain('good');
    });

    it('a restarted habit in its second journey', () => {
      const restarted = mock().active.find(
        (h) => statusWindows(h.decisions).restartedOn.length > 0,
      );
      some(restarted && restarted.state.startedOn > restarted.habit.createdOn);
      expect(restarted?.state.periods.some((p) => p.event === 'finish')).toBe(true);
      expect(restarted?.state.journeyPeriods.length).toBeGreaterThan(7);
      expect(restarted?.state.journeyPeriods.length).toBeLessThan(
        restarted?.state.periods.length ?? 0,
      );
    });

    it('completed and archived habits in two different years each', () => {
      for (const [status, tab] of [
        ['completed', 'finished'],
        ['archived', 'archived'],
      ] as const) {
        const items = mock()
          .habits.filter((h) => h.habit.status === status)
          .map((h) => ({ id: h.habit.id, on: shelvedOn(h.habit, h.decisions, tab) }));
        expect(shelfYears(items).length).toBeGreaterThanOrEqual(2);
      }
      for (const h of mock().habits.filter((x) => x.habit.status === 'completed')) {
        expect(completedOnOf(h.decisions)).toBeDefined();
        expect([h.habit.name, h.state.finishReached]).toEqual([h.habit.name, true]);
      }
    });

    it('a build-up total and an avoided total', () => {
      const totals = mock().active.map((h) => ({
        kind: h.habit.kind,
        total: totalModel({ ...h, currency: 'EUR', t, today }),
      }));
      for (const kind of ['build_up', 'cut_down', 'fixed'] as Kind[]) {
        some(totals.find((x) => x.kind === kind && x.total));
      }
    });

    it('days with several entries, today among them', () => {
      const several = (on: (d: ISODate) => boolean) =>
        mock().active.some((h) => {
          const days = h.logs.map((l) => l.date).filter(on);
          return new Set(days).size < days.length;
        });
      expect(several((d) => d === today)).toBe(true);
      expect(several((d) => d < today)).toBe(true);
    });

    it('a reminder on and one off', () => {
      const { active } = mock();
      some(active.find((h) => h.reminder?.enabled && h.reminder.daysMask === 0b1111111));
      some(active.find((h) => h.reminder?.enabled && h.reminder.daysMask !== 0b1111111));
      some(active.find((h) => h.reminder?.enabled && h.reminder.whenWhere));
      some(active.find((h) => h.reminder?.enabled === false));
    });

    it('icons, a long name, and habits with and without why and identity', () => {
      const habits = mock().active.map((h) => h.habit);
      some(habits.find((h) => h.icon === UNKNOWN_ICON));
      const icons = new Set(habits.map((h) => h.icon));
      expect(HABIT_ICON_KEYS.filter((k) => icons.has(k)).length).toBeGreaterThanOrEqual(8);
      some(habits.find((h) => h.name.length === 40));
      for (const field of ['why', 'identity'] as const) {
        some(habits.find((h) => h[field]));
        some(habits.find((h) => h[field] === null));
      }
    });

    it('two full past years with reviews, and a comparison', () => {
      const { inputs } = mock();
      const years = recapYears(inputs, today);
      expect(years).toEqual(expect.arrayContaining([year - 1, year - 2]));
      for (const past of [year - 1, year - 2]) {
        const recap = buildRecap(inputs, past, today);
        // Full: no habit began inside the year as the first of all.
        expect(recap?.since).toBeNull();
        expect(recap?.daysShownUp).toBeGreaterThan(200);
        expect(recap?.previous).not.toBeNull();
      }
    });

    it('a comeback, and every card of the review', () => {
      const { inputs } = mock();
      for (const of of recapYears(inputs, today).filter((y) => y !== year - 3)) {
        const recap = buildRecap(inputs, of, today);
        expect(recap?.comebacks).toBeGreaterThan(0);
      }
      const recap = buildRecap(inputs, year - 1, today)!;
      const kinds = new Set(recapCards(recap, t, 'EUR').map((card) => card.kind));
      expect([...kinds].sort()).toEqual(
        [
          ...['intro', 'days', 'top', 'streak', 'comebacks', 'levels', 'limit', 'growth'],
          ...['month', 'compare', 'summary'],
        ].sort(),
      );
      expect(recap.top).toHaveLength(3);
      expect(recap.completed).toBeGreaterThan(0);
    });
  });
});
