import { t } from 'i18next';
import { initI18n } from '@/i18n';
import type { Recap, RecapTopHabit } from '@/domain/recap';
import { formatAmountUnit } from '@/lib/format';
import { recapCards } from '../recapModel';

initI18n();

function top(over: Partial<RecapTopHabit> = {}): RecapTopHabit {
  return {
    habitId: 'h1',
    name: 'Read',
    icon: 'book',
    measure: 'count',
    unit: 'pages',
    unitOne: null,
    daysShownUp: 31,
    entries: 40,
    total: 2140,
    ...over,
  };
}

function recap(over: Partial<Recap> = {}): Recap {
  return {
    year: 2026,
    since: null,
    through: '2026-12-31',
    daysShownUp: 120,
    entries: 200,
    top: [top(), top({ habitId: 'h2', name: 'Walk' })],
    bestStreak: { habitId: 'h1', name: 'Read', length: 12, period: 'day' },
    comebacks: 3,
    levelUps: 4,
    completed: 1,
    withinLimit: null,
    growth: null,
    strongestMonth: { month: 3, days: 25 },
    previous: null,
    ...over,
  };
}

const cards = (r: Recap) => recapCards(r, t, 'EUR');
const kinds = (r: Recap) => cards(r).map((c) => c.kind);

describe('recapCards', () => {
  it('orders cards as in the spec and skips empty ones', () => {
    expect(kinds(recap())).toEqual([
      'intro',
      'days',
      'top',
      'top',
      'streak',
      'comebacks',
      'levels',
      'month',
      'summary',
    ]);
    const full = recap({
      withinLimit: { days: 9, names: ['Soda', 'Tea'] },
      growth: {
        habitId: 'g',
        name: 'Run',
        kind: 'build_up',
        measure: 'minutes',
        unit: null,
        unitOne: null,
        period: 'day',
        levels: 3,
        from: 6,
        to: 30,
      },
      previous: { daysShownUp: 80, entries: 100, levelUps: 1 },
    });
    expect(kinds(full)).toEqual([
      'intro',
      'days',
      'top',
      'top',
      'streak',
      'comebacks',
      'levels',
      'limit',
      'growth',
      'month',
      'compare',
      'summary',
    ]);
    const bare = recap({
      top: [],
      bestStreak: null,
      comebacks: 0,
      levelUps: 0,
      completed: 0,
      strongestMonth: null,
    });
    expect(kinds(bare)).toEqual(['intro', 'days', 'summary']);
  });

  it('names a total and a level of one in the singular', () => {
    const r = recap({
      top: [
        top({ habitId: 'a', name: 'Read', total: 1 }),
        top({ habitId: 'b', name: 'Water', unit: 'glasses', unitOne: 'glass', total: 1 }),
      ],
      growth: {
        habitId: 'b',
        name: 'Water',
        kind: 'build_up',
        measure: 'count',
        unit: 'glasses',
        unitOne: 'glass',
        period: 'day',
        levels: 2,
        from: 1,
        to: 3,
      },
    });
    const lines = cards(r).filter((c) => c.kind === 'top');
    expect(lines[0].line).toMatch(/\b1 page\b/);
    expect(lines[1].a11y).toMatch(/\b1 glass\b/);
    const growth = cards(r).find((c) => c.kind === 'growth');
    expect(growth?.line).toMatch(/\b1 glass\b/);
    expect(growth?.line).toMatch(/\b3 glasses\b/);
  });

  it('the growth line says the period', () => {
    const growthLine = (period: 'day' | 'week' | 'month', levels: number, to: number) =>
      cards(
        recap({
          growth: {
            habitId: 'g',
            name: 'Read',
            kind: 'build_up',
            measure: 'minutes',
            unit: null,
            unitOne: null,
            period,
            levels,
            from: 6,
            to,
          },
        }),
      ).find((c) => c.kind === 'growth')?.line;
    expect(growthLine('day', 4, 30)).toBe('level ups on Read, from 6 min to 30 min a day.');
    expect(growthLine('week', 4, 30)).toBe('level ups on Read, from 6 min to 30 min a week.');
    expect(growthLine('month', 4, 30)).toBe('level ups on Read, from 6 min to 30 min a month.');
    expect(growthLine('day', 1, 12)).toBe('level up on Read, from 6 min to 12 min a day.');
    expect(growthLine('week', 1, 12)).toBe('level up on Read, from 6 min to 12 min a week.');
  });

  it('groups counts through the shared formatter', () => {
    const r = recap({ top: [top({ total: 1234 })] });
    expect(cards(r).find((c) => c.kind === 'top')?.line).toContain('1,234 pages');
  });

  it('formats each measure on top cards', () => {
    const r = recap({
      top: [
        top({ habitId: 'a', name: 'Run', measure: 'minutes', unit: null, total: 2880 }),
        top({ habitId: 'b', name: 'Save', measure: 'money', unit: null, total: 32000 }),
        top({ habitId: 'c', name: 'Read' }),
        top({
          habitId: 'd',
          name: 'Floss',
          measure: 'check',
          unit: null,
          daysShownUp: 15,
          total: 15,
        }),
      ],
    });
    const lines = cards(r).filter((c) => c.kind === 'top');
    expect(lines[0].line).toContain(formatAmountUnit(2880, 'minutes', 'EUR', null, t));
    expect(lines[1].line).toContain('€320');
    expect(lines[2].line).toContain('2,140 pages');
    expect(lines[3].a11y).toContain('15 days');
    expect(lines[3].line).not.toMatch(/in all/);
  });

  it('names the first year with since', () => {
    const c = cards(recap({ since: '2026-11-26' }))[0];
    expect(c.overline).toBe('Since Nov 26');
    expect(c.line).toBe('Your 2026 in habits, since Nov 26');
    expect(cards(recap())[0].line).toBe('Your 2026 in habits');
  });

  it('never shows a miss count', () => {
    const r = recap({ previous: { daysShownUp: 200, entries: 1, levelUps: 0 } });
    for (const c of cards(r)) {
      for (const text of [c.overline, c.line, c.a11y]) expect(text).not.toMatch(/miss/i);
    }
  });

  it('shows only the non-zero half of levels and completions', () => {
    const levels = (over: Partial<Recap>) => cards(recap(over)).find((c) => c.kind === 'levels')!;
    expect(levels({ levelUps: 4, completed: 0 }).line).not.toMatch(/goal/);
    const done = levels({ levelUps: 0, completed: 2 });
    expect(done.big).toBe('2');
    expect(done.line).toBe('goals reached.');
    expect(levels({ levelUps: 4, completed: 1 }).line).toContain('1 goal');
    expect(kinds(recap({ levelUps: 0, completed: 0 }))).not.toContain('levels');
  });

  it('cycles card colours so neighbours differ', () => {
    const list = cards(recap());
    list.slice(1).forEach((c, i) => expect(c.color).not.toBe(list[i].color));
  });

  it('gives every card a full TalkBack sentence', () => {
    for (const c of cards(recap({ previous: { daysShownUp: 80, entries: 1, levelUps: 0 } }))) {
      expect(c.a11y.length).toBeGreaterThan(0);
      if (c.big !== null) expect(c.a11y).toContain(c.big);
    }
  });

  it('reads the comparison to TalkBack from en.ts', () => {
    const r = recap({ previous: { daysShownUp: 80, entries: 150, levelUps: 1 } });
    const compare = cards(r).find((c) => c.kind === 'compare')!;
    const spoken = t('recap.compareSpoken', { label: 'Days showing up', last: '80', now: '120' });
    expect(spoken).toBe('Days showing up: 80, now 120.');
    expect(compare.a11y).toBe(
      `Compared with 2025. More days than last year. ${spoken} ` +
        `${t('recap.compareSpoken', { label: 'Entries', last: '150', now: '200' })} ` +
        `${t('recap.compareSpoken', { label: 'Level ups', last: '1', now: '4' })}`,
    );
  });

  it('pluralises the streak by the habit period', () => {
    const streak = (period: 'day' | 'week' | 'month', length: number) =>
      cards(recap({ bestStreak: { habitId: 'h', name: 'Read', length, period } })).find(
        (c) => c.kind === 'streak',
      )!;
    expect(streak('week', 5).line).toBe('weeks in a row with Read.');
    expect(streak('month', 1).line).toBe('month in a row with Read.');
  });
});
