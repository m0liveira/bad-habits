import { BACKUP_FORMAT, type BackupFile } from '@/backup/backupFile';
import { addDays, parseISO, periodRangeFor } from '@/domain/engine';
import type { ISODate, Weekday } from '@/domain/types';
import { ackKey } from '@/state/acknowledgements';
import {
  mockHistory,
  seenBy,
  type MockHistory,
  type MockPeriod,
  type MockSpec,
} from './mockHistory';

const WEEKDAYS = 0b0111110;

/** Rounded to an amount that looks typed. */
const down = (value: number, p: MockPeriod): number => Math.floor(value / p.unit) * p.unit;
const up = (value: number, p: MockPeriod): number => Math.ceil(value / p.unit) * p.unit;

/** Build up and fixed: the target or a little over it. */
const met = (p: MockPeriod): number => up(p.target * (1 + 0.25 * p.rand() ** 2), p);
/** Build up and fixed: some of the target, or nothing at all. */
const short = (p: MockPeriod): number =>
  p.rand() < 0.5 ? 0 : down(p.target * (0.3 + 0.4 * p.rand()), p);
/** Cut down: at the limit or under it. */
const kept = (p: MockPeriod): number => down(p.target * (0.65 + 0.35 * p.rand()), p);
/** Cut down: over the limit. */
const over = (p: MockPeriod): number => p.target + Math.max(p.unit, down(p.target * 0.3, p));

/** Met, with one miss in every `every` periods: a single miss costs no level. */
const steady =
  (every: number, at: number) =>
  (p: MockPeriod): number =>
    p.index % every === at ? short(p) : met(p);
const keptSteady =
  (every: number, at: number) =>
  (p: MockPeriod): number =>
    p.index % every === at ? over(p) : kept(p);

/** A little ahead of the pace, and short of the target until the last day. */
const onPace = (p: MockPeriod): number =>
  p.pace >= p.target ? p.target : Math.min(p.target - p.unit, up(p.pace * 1.05, p));
const behind = (p: MockPeriod): number => down(p.pace * 0.4, p);
const within = (p: MockPeriod): number => Math.max(p.unit, down(p.pace * 0.5, p));

/** Cut down to a few cups: usually the limit itself, sometimes one less, rarely one too many. */
const cups = (p: MockPeriod): number => {
  const luck = p.rand();
  if (luck < 0.08) return p.target + 1;
  return luck < 0.32 ? p.target - 1 : p.target;
};

/** How often a reading day worked out, by month: a good spring, a slow summer. */
const READING_LUCK = [0.75, 0.7, 0.9, 0.95, 0.9, 0.75, 0.6, 0.55, 0.75, 0.8, 0.7, 0.6];

/**
 * A whole phone of believable data for screenshots and checks (development builds only), dated back
 * from `today`: every kind, measure, period and state the app can show. Pure, and the same for the
 * same day. `settings` are the phone's own `settings.*` values: they are passed through, and the
 * habits follow their week start. Every habit's id starts with `MOCK_ID_PREFIX`.
 */
export function mockBackup(today: ISODate, settings: Record<string, unknown>): BackupFile {
  const weekStart: Weekday = settings['settings.weekStart'] === 0 ? 0 : 1;
  const { y: year, m: month, d: day } = parseISO(today);
  const ago = (days: number): ISODate => addDays(today, -days);
  const inYear = (yearsAgo: number, monthDay: string): ISODate => `${year - yearsAgo}-${monthDay}`;
  /** The first day of the month `months` before this one. */
  const monthsAgo = (months: number): ISODate => {
    let first = periodRangeFor(today, 'month', weekStart).start;
    for (let i = 0; i < months; i++) first = periodRangeFor(addDays(first, -1), 'month', 1).start;
    return first;
  };

  const histories: MockHistory[] = [];
  /** Level-ups the person has not seen yet. */
  const unseen = new Map<MockHistory, number>();
  const add = (spec: MockSpec): MockHistory => {
    const history = mockHistory(spec, weekStart, today);
    histories.push(history);
    return history;
  };

  // The two long ones, behind the years in review.
  add({
    key: 'read',
    name: 'Read',
    icon: 'book-open',
    kind: 'build_up',
    measure: 'minutes',
    period: 'day',
    why: 'To end the day with a story instead of a screen',
    identity: 'reads every day',
    createdOn: inYear(3, '11-10'),
    goal: { finalGoal: 20, startPercent: 40 },
    onFinish: { raiseBy: 5 },
    reminder: { time: '21:30', whenWhere: 'in bed, before the lights go out' },
  }).live(
    today,
    (p) => (p.ago <= 5 || p.rand() < READING_LUCK[parseISO(p.range.start).m - 1] ? met : short)(p),
    (p) => p.target + 2,
  );
  add({
    key: 'coffee',
    name: 'Coffee',
    icon: 'coffee',
    kind: 'cut_down',
    measure: 'count',
    period: 'day',
    units: ['cups', 'cup'],
    why: 'To sleep through the night',
    createdOn: inYear(3, '11-24'),
    goal: { baseline: 5, limit: 2 },
    onFinish: 'guard',
    entries: (p) => (p.ago < 60 ? 'each' : 1),
  }).live(
    today,
    // Yesterday always has several entries.
    (p) => (p.ago === 1 ? p.target : cups(p)),
    () => 1,
  );

  // Every day.
  add({
    key: 'floss',
    name: 'Floss',
    icon: 'smile',
    kind: 'fixed',
    measure: 'check',
    period: 'day',
    createdOn: ago(64),
    goal: { target: 1 },
  }).live(
    today,
    (p) => (p.ago % 13 === 9 ? 0 : 1),
    () => 1,
  );
  add({
    key: 'water',
    name: 'Drink water',
    icon: 'droplet',
    kind: 'fixed',
    measure: 'count',
    period: 'day',
    units: ['glasses', 'glass'],
    identity: 'takes care of my body',
    createdOn: ago(45),
    goal: { target: 8 },
    entries: 4,
  }).live(today, steady(8, 5), () => 5);
  add({
    key: 'lights-out',
    name: 'Lights out by 11 pm',
    icon: 'moon',
    kind: 'fixed',
    measure: 'check',
    period: 'day',
    why: 'Mornings feel better after a whole night',
    createdOn: ago(33),
    goal: { target: 1 },
    reminder: { time: '22:15', daysMask: WEEKDAYS },
  }).live(today, (p) => (p.ago === 1 || p.ago % 9 === 6 ? 0 : 1));
  const guitar = add({
    key: 'guitar',
    name: 'Practice guitar',
    icon: 'guitar',
    kind: 'build_up',
    measure: 'minutes',
    period: 'day',
    why: 'To play one whole song for my friends',
    identity: 'makes music',
    createdOn: ago(30),
    goal: { finalGoal: 30, startPercent: 40 },
  });
  // Two misses in 30 days: the 28th good day, yesterday, is the second level-up.
  guitar.live(today, (p) => (p.index === 8 || p.index === 20 ? short : met)(p));
  unseen.set(guitar, 1);
  // 84 good days take this habit through its five levels and their four weeks at the end.
  add({
    key: 'push-ups',
    name: 'Push-ups',
    icon: 'dumbbell',
    kind: 'build_up',
    measure: 'count',
    period: 'day',
    units: ['reps', 'rep'],
    why: 'To carry the shopping up without a break',
    createdOn: ago(92),
    goal: { finalGoal: 30, startPercent: 20 },
    entries: 2,
  }).live(today, steady(16, 9), (p) => Math.floor(p.target / 2));
  add({
    key: 'phone',
    name: 'Phone in bed',
    icon: 'smartphone',
    kind: 'cut_down',
    measure: 'minutes',
    period: 'day',
    why: 'The night is for sleeping',
    createdOn: ago(95),
    goal: { baseline: 60, limit: 15 },
  }).live(today, keptSteady(16, 9));
  const meditate = add({
    key: 'meditate',
    name: 'Meditate',
    icon: 'flower-2',
    kind: 'build_up',
    measure: 'minutes',
    period: 'day',
    createdOn: ago(75),
    goal: { finalGoal: 20, startPercent: 50 },
  });
  meditate.live(ago(26), steady(12, 7));
  meditate.archive(ago(26));
  meditate.restore(today);
  meditate.live(today, met, (p) => p.target);
  const spanish = add({
    key: 'spanish',
    name: 'Spanish',
    icon: 'languages',
    kind: 'build_up',
    measure: 'minutes',
    period: 'day',
    why: 'To talk with my neighbours in their language',
    identity: 'keeps learning',
    createdOn: ago(150),
    goal: { finalGoal: 20, startPercent: 50 },
  });
  spanish.live(ago(60), steady(14, 8));
  spanish.complete(ago(60));
  spanish.restart(ago(24), { finalGoal: 40, startPercent: 30 });
  spanish.live(today, steady(10, 6), (p) => p.target + 3);

  // Every week.
  add({
    key: 'gym',
    name: 'Gym',
    icon: 'bike',
    kind: 'build_up',
    measure: 'count',
    period: 'week',
    units: ['sessions', 'session'],
    identity: 'trains every week',
    createdOn: ago(87),
    goal: { finalGoal: 4, startPercent: 50 },
    entries: 'each',
  }).live(today, (p) => (p.index % 6 === 4 ? Math.max(0, p.target - 1) : p.target), behind);
  add({
    key: 'run',
    name: 'Run',
    icon: 'footprints',
    kind: 'build_up',
    measure: 'minutes',
    period: 'week',
    why: 'The park looks different before breakfast',
    createdOn: ago(100),
    goal: { finalGoal: 150, startPercent: 40 },
  }).live(today, steady(7, 5), onPace);
  add({
    key: 'takeaway',
    name: 'Takeaway',
    icon: 'utensils',
    kind: 'cut_down',
    measure: 'money',
    period: 'week',
    createdOn: ago(66),
    goal: { baseline: 6000, limit: 2000 },
    entries: 2,
  }).live(today, keptSteady(6, 3), (p) => p.target + 850);
  add({
    key: 'wine',
    name: 'Wine',
    icon: 'wine',
    kind: 'cut_down',
    measure: 'count',
    period: 'week',
    units: ['glasses', 'glass'],
    createdOn: ago(118),
    goal: { baseline: 10, limit: 4 },
    entries: 'each',
  }).live(today, keptSteady(8, 5), () => 1);
  add({
    key: 'call-parents',
    name: 'Call my parents and ask about their week',
    icon: 'house',
    kind: 'fixed',
    measure: 'check',
    period: 'week',
    why: 'They always pick up',
    createdOn: ago(80),
    goal: { target: 1 },
  }).live(today, (p) => (p.index % 9 === 5 ? 0 : 1));
  // Too new to be judged, unless the week has just turned; nobody has picked an icon for it.
  add({
    key: 'stretch',
    name: 'Stretch',
    icon: 'unknown',
    kind: 'fixed',
    measure: 'minutes',
    period: 'week',
    createdOn: ago(2),
    goal: { target: 60 },
  }).live(today, met, () => 15);

  // Every month.
  add({
    key: 'side-project',
    name: 'Side project',
    icon: 'code',
    kind: 'build_up',
    measure: 'minutes',
    period: 'month',
    identity: 'finishes what I start',
    createdOn: ago(215),
    goal: { finalGoal: 600, startPercent: 40 },
  }).live(today, (p) => (p.ago === 3 ? short : met)(p), onPace);
  add({
    key: 'invest',
    name: 'Invest',
    icon: 'coins',
    kind: 'build_up',
    measure: 'money',
    period: 'month',
    createdOn: ago(130),
    goal: { finalGoal: 30000, startPercent: 40 },
    entries: 2,
  }).live(today, met, (p) => p.target);
  add({
    key: 'clothes',
    name: 'New clothes',
    icon: 'shopping-cart',
    kind: 'cut_down',
    measure: 'money',
    period: 'month',
    createdOn: ago(165),
    goal: { baseline: 25000, limit: 10000 },
    entries: 2,
  }).live(today, (p) => (p.ago === 2 ? over : kept)(p), within);
  add({
    key: 'holiday',
    name: 'Holiday fund',
    icon: 'piggy-bank',
    kind: 'fixed',
    measure: 'money',
    period: 'month',
    why: 'Two weeks by the sea',
    createdOn: ago(200),
    goal: { target: 15000, finalTotal: 180000 },
    entries: 2,
  }).live(today, (p) => (p.ago === 4 ? short : met)(p), behind);
  // Twelve books, the last one today.
  add({
    key: 'books',
    name: 'Finish twelve books',
    icon: 'graduation-cap',
    kind: 'fixed',
    measure: 'count',
    period: 'month',
    units: ['books', 'book'],
    identity: 'finishes books',
    createdOn: monthsAgo(5),
    goal: { target: 2, finalTotal: 12 },
    entries: 'each',
  }).live(
    today,
    (p) => (p.ago === 2 ? 3 : 2),
    () => 1,
  );

  // On the shelf.
  const walk = add({
    key: 'walk',
    name: 'Morning walk',
    icon: 'sun',
    kind: 'build_up',
    measure: 'minutes',
    period: 'day',
    why: 'Daylight before the first meeting',
    identity: 'starts the day outside',
    createdOn: inYear(1, '01-08'),
    goal: { finalGoal: 40, startPercent: 50 },
  });
  walk.live(inYear(1, '04-04'), steady(12, 7), met);
  walk.complete(inYear(1, '04-04'));
  const cigarettes = add({
    key: 'cigarettes',
    name: 'Cigarettes',
    icon: 'cigarette',
    kind: 'cut_down',
    measure: 'count',
    period: 'day',
    units: ['cigarettes', 'cigarette'],
    why: 'To breathe on the stairs',
    createdOn: inYear(1, '08-20'),
    goal: { baseline: 10, limit: 2 },
  });
  cigarettes.live(inYear(1, '11-27'), keptSteady(16, 9), () => 1);
  cigarettes.complete(inYear(1, '11-27'));
  const emergency = add({
    key: 'emergency',
    name: 'Emergency fund',
    icon: 'wallet',
    kind: 'fixed',
    measure: 'money',
    period: 'month',
    createdOn: inYear(2, '02-01'),
    goal: { target: 20000, finalTotal: 100000 },
    entries: 2,
  });
  const twenty = (): number => 20000;
  emergency.live(inYear(2, '06-28'), twenty, twenty);
  emergency.complete(inYear(2, '06-28'));
  const swim = add({
    key: 'swim',
    name: 'Swim',
    icon: 'waves',
    kind: 'build_up',
    measure: 'count',
    period: 'week',
    units: ['laps', 'lap'],
    createdOn: inYear(1, '02-10'),
    goal: { finalGoal: 40, startPercent: 30 },
    entries: 2,
  });
  swim.live(inYear(1, '07-20'), steady(4, 2));
  swim.archive(inYear(1, '07-20'));
  const sudoku = add({
    key: 'sudoku',
    name: 'Sudoku',
    icon: 'brain',
    kind: 'fixed',
    measure: 'check',
    period: 'day',
    createdOn: inYear(2, '03-01'),
    goal: { target: 1 },
  });
  sudoku.live(inYear(2, '05-10'), (p) => (p.rand() < 0.8 ? 1 : 0));
  sudoku.archive(inYear(2, '05-10'));

  // In the order they were made, as the app numbers them.
  histories.sort((a, b) => a.habit.createdOn.localeCompare(b.habit.createdOn));
  histories.forEach((h, i) => (h.habit.sortOrder = i));

  const acks = histories.flatMap((h): [string, unknown][] => {
    const ack = seenBy(h, today, unseen.get(h));
    return ack.levelUpsSeen > 0 || ack.finishSeen ? [[ackKey(h.habit.id), ack]] : [];
  });
  return {
    app: 'bad-habits',
    format: BACKUP_FORMAT,
    exportedAt: new Date(year, month - 1, day).toISOString(),
    data: {
      habits: histories.map((h) => h.habit),
      revisions: histories.flatMap((h) => h.revisions),
      reminders: histories.map((h) => h.reminder),
      logs: histories.flatMap((h) => h.logs),
      decisions: histories.flatMap((h) => h.decisions),
      settings: {
        ...Object.fromEntries(
          Object.entries(settings).filter(([key]) => key.startsWith('settings.')),
        ),
        ...Object.fromEntries(acks),
      },
    },
  };
}
