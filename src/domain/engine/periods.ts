import type { ISODate, Period, PeriodRange, Weekday } from '../types';

const MS_PER_DAY = 86_400_000;

const pad = (n: number, width: number) => String(n).padStart(width, '0');

function toUTC(d: ISODate): number {
  const { y, m, d: day } = parseISO(d);
  return Date.UTC(y, m - 1, day);
}

function fromUTC(ms: number): ISODate {
  const dt = new Date(ms);
  return `${pad(dt.getUTCFullYear(), 4)}-${pad(dt.getUTCMonth() + 1, 2)}-${pad(dt.getUTCDate(), 2)}`;
}

export function parseISO(d: ISODate): { y: number; m: number; d: number } {
  const [y, m, day] = d.split('-').map(Number);
  return { y, m, d: day };
}

export function addDays(d: ISODate, n: number): ISODate {
  return fromUTC(toUTC(d) + n * MS_PER_DAY);
}

/** b - a, in calendar days. */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b) - toUTC(a)) / MS_PER_DAY);
}

export function dayOfWeek(d: ISODate): Weekday {
  return new Date(toUTC(d)).getUTCDay() as Weekday;
}

export function compareISO(a: ISODate, b: ISODate): -1 | 0 | 1 {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function periodRangeFor(d: ISODate, period: Period, weekStart: Weekday): PeriodRange {
  if (period === 'day') return { start: d, end: d };
  if (period === 'week') {
    const offset = (dayOfWeek(d) - weekStart + 7) % 7;
    const start = addDays(d, -offset);
    return { start, end: addDays(start, 6) };
  }
  const { y, m } = parseISO(d);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    start: `${pad(y, 4)}-${pad(m, 2)}-01`,
    end: `${pad(y, 4)}-${pad(m, 2)}-${pad(lastDay, 2)}`,
  };
}

export function daysInRange(r: PeriodRange): number {
  return diffDays(r.start, r.end) + 1;
}

/** All periods intersecting [from, to], in order. */
export function enumeratePeriods(
  from: ISODate,
  to: ISODate,
  period: Period,
  weekStart: Weekday,
): PeriodRange[] {
  const out: PeriodRange[] = [];
  if (compareISO(from, to) > 0) return out;
  let range = periodRangeFor(from, period, weekStart);
  while (compareISO(range.start, to) <= 0) {
    out.push(range);
    range = periodRangeFor(addDays(range.end, 1), period, weekStart);
  }
  return out;
}
