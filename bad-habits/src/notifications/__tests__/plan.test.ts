import { t } from 'i18next';
import { evaluate, type HabitState } from '@/domain/engine';
import type { Habit, LogEntry, Reminder, Revision } from '@/domain/types';
import type { HabitBundle } from '@/data/repository';
import { initI18n } from '@/i18n';
import { defaultSettings, type AppSettings } from '@/state/store';
import { makeHabit, makeLog, makeRevision } from '../../../test/factories';
import { dueEveningId, planNotifications, type PlannedNotification } from '../plan';

initI18n();
const today = '2026-11-26';
const at = (hour: number, minute = 0) => new Date(2026, 10, 26, hour, minute, 0);

// Monday to Friday: bits 1..5.
const weekdays = 0b0111110;

function bundle(
  habit: Partial<Habit>,
  opts: {
    revision?: Partial<Revision>;
    reminder?: Partial<Reminder> | null;
    logs?: LogEntry[];
  } = {},
): HabitBundle {
  const h = makeHabit({ createdOn: '2026-11-20', ...habit });
  return {
    habit: h,
    revisions: [makeRevision({ habitId: h.id, effectiveFrom: h.createdOn, ...opts.revision })],
    logs: opts.logs ?? [],
    decisions: [],
    reminder:
      opts.reminder === null
        ? null
        : {
            habitId: h.id,
            enabled: false,
            time: '21:00',
            daysMask: 0b1111111,
            whenWhere: null,
            ...opts.reminder,
          },
  };
}

interface Opts {
  now?: Date;
  settings?: Partial<AppSettings>;
}

function inputs(bundles: HabitBundle[], opts: Opts) {
  const states: Record<string, HabitState> = {};
  for (const b of bundles) states[b.habit.id] = evaluate({ ...b, today });
  return {
    bundles,
    states,
    settings: { ...defaultSettings, ...opts.settings },
    today,
    now: opts.now ?? at(9),
  };
}

const plan = (bundles: HabitBundle[], opts: Opts = {}): PlannedNotification[] =>
  planNotifications({ ...inputs(bundles, opts), t });

const noEvening = { settings: { eveningCheck: { enabled: false, time: '21:30' } } };
const reminders = (p: PlannedNotification[]) => p.filter((n) => n.kind === 'reminder');
const evenings = (p: PlannedNotification[]) => p.filter((n) => n.kind === 'evening');

describe('planNotifications', () => {
  it('plans a weekday Read reminder with the intention and the minutes action', () => {
    const read = bundle(
      { id: 'read', name: 'Read' },
      {
        reminder: {
          enabled: true,
          time: '21:00',
          daysMask: weekdays,
          whenWhere: 'after dinner, on the couch',
        },
      },
    );
    const entries = reminders(plan([read], noEvening));
    expect(entries).toHaveLength(5);
    expect(entries.map((e) => e.kind === 'reminder' && e.weekday)).toEqual([1, 2, 3, 4, 5]);
    for (const e of entries) {
      expect(e).toMatchObject({
        habitId: 'read',
        hour: 21,
        minute: 0,
        categoryId: 'log-minutes',
        body: 'I will read at 21:00 after dinner, on the couch.',
      });
    }
    expect(entries[0].id).toBe('reminder:read:1');
    expect(entries[0].title).toBe('Read');
  });

  it('uses the habit name as the body without a when/where', () => {
    const walk = bundle(
      { id: 'walk', name: 'Walk', measure: 'check', kind: 'fixed' },
      {
        revision: { finalGoal: null, startPercent: null, target: 1, endless: true },
        reminder: { enabled: true, daysMask: 1 },
      },
    );
    const [entry] = reminders(plan([walk], noEvening));
    expect(entry).toMatchObject({ body: 'Walk', categoryId: 'log-check', weekday: 0 });
  });

  it('plans one daily entry when every day is chosen', () => {
    const read = bundle(
      { id: 'read', name: 'Read' },
      { reminder: { enabled: true, time: '07:15', daysMask: 0b1111111 } },
    );
    expect(reminders(plan([read], noEvening))).toEqual([
      expect.objectContaining({ id: 'reminder:read:daily', weekday: null, hour: 7, minute: 15 }),
    ]);
  });

  it('plans nothing for an archived habit or a disabled reminder', () => {
    const archived = bundle({ id: 'a', status: 'archived' }, { reminder: { enabled: true } });
    const off = bundle({ id: 'b' }, { reminder: { enabled: false } });
    expect(plan([archived, off], noEvening)).toEqual([]);
  });

  it('gives a cut_down reminder no category', () => {
    const phone = bundle(
      { id: 'phone', name: 'Phone', kind: 'cut_down' },
      {
        revision: { finalGoal: null, startPercent: null, baseline: 120, limit: 30 },
        reminder: { enabled: true, daysMask: 1 },
      },
    );
    expect(reminders(plan([phone], noEvening))[0]).toMatchObject({ categoryId: null, url: null });
  });

  it('opens the amount entry for a money reminder', () => {
    const save = bundle(
      { id: 'save', name: 'Save', measure: 'money' },
      { revision: { finalGoal: 5000 }, reminder: { enabled: true, daysMask: 1 } },
    );
    expect(reminders(plan([save], noEvening))[0]).toMatchObject({
      categoryId: null,
      url: '/habit/save?log=1',
    });
  });

  it.each(['week', 'month'] as const)(
    'opens the amount entry for a %s minutes reminder instead of one-tap done',
    (period) => {
      const read = bundle(
        { id: 'read', name: 'Read', measure: 'minutes', period },
        { revision: { finalGoal: 300 }, reminder: { enabled: true, daysMask: 1 } },
      );
      expect(reminders(plan([read], noEvening))[0]).toMatchObject({
        categoryId: null,
        url: '/habit/read?log=1',
      });
    },
  );

  it('uses +1 for a count reminder', () => {
    const pushups = bundle(
      { id: 'push', name: 'Push-ups', measure: 'count' },
      { reminder: { enabled: true, daysMask: 1 } },
    );
    expect(reminders(plan([pushups], noEvening))[0]).toMatchObject({ categoryId: 'log-count' });
  });

  const read = (logs: LogEntry[] = []) =>
    bundle({ id: 'read', name: 'Read' }, { reminder: null, logs });
  const walk = (logs: LogEntry[] = []) =>
    bundle(
      { id: 'walk', name: 'Walk', measure: 'check', kind: 'fixed' },
      {
        revision: { finalGoal: null, startPercent: null, target: 1, endless: true },
        reminder: null,
        logs,
      },
    );
  const phone = bundle(
    { id: 'phone', name: 'Phone', kind: 'cut_down' },
    { revision: { finalGoal: null, startPercent: null, baseline: 120, limit: 30 }, reminder: null },
  );

  it('plans tonight with the count of unmet daily habits, cut_down never counted', () => {
    const entries = evenings(
      plan([read(), walk([makeLog(today, 1, 'walk')]), phone], { now: at(20) }),
    );
    expect(entries[0]).toMatchObject({
      id: `evening:${today}`,
      date: today,
      hour: 21,
      minute: 30,
      count: 1,
      body: '1 habit left today.',
    });
  });

  it('skips tonight when everything is met but plans the next 6 days', () => {
    const entries = evenings(
      plan([read([makeLog(today, 30, 'read')]), walk([makeLog(today, 1, 'walk')]), phone], {
        now: at(20),
      }),
    );
    expect(entries.map((e) => e.kind === 'evening' && e.date)).toEqual([
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
    for (const e of entries) expect(e).toMatchObject({ count: 2, body: '2 habits left today.' });
  });

  it('skips tonight once the evening check time has passed', () => {
    const entries = evenings(plan([read(), walk()], { now: at(22) }));
    expect(entries).toHaveLength(6);
    expect(entries.some((e) => e.kind === 'evening' && e.date === today)).toBe(false);
  });

  it('plans no evening check when it is disabled or nothing daily is active', () => {
    expect(evenings(plan([read(), walk()], { now: at(20), ...noEvening }))).toEqual([]);
    expect(evenings(plan([phone], { now: at(20) }))).toEqual([]);
  });

  it('an empty phone plans nothing', () => {
    for (const now of [at(9), at(21, 30), at(23)]) {
      expect(plan([], { now })).toEqual([]);
      expect(dueEveningId(inputs([], { now }))).toBeNull();
    }
  });

  it("names tonight's check as due once its time has passed, while a habit is left", () => {
    const due = (bundles: HabitBundle[], opts: Opts) => dueEveningId(inputs(bundles, opts));
    const met = read([makeLog(today, 30, 'read')]);
    expect(due([read(), walk()], { now: at(21, 29) })).toBeNull();
    expect(due([read(), walk()], { now: at(21, 30) })).toBe(`evening:${today}`);
    expect(due([met, walk()], { now: at(22) })).toBe(`evening:${today}`);
    expect(due([met, phone], { now: at(22) })).toBeNull();
    expect(due([read(), walk()], { now: at(22), ...noEvening })).toBeNull();
  });
});
