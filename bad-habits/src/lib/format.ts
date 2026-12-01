import type { TFunction } from 'i18next';
import type { AppSettings } from '../state/store';
import type { ISODate, Measure } from '../domain/types';
import { draftUnitOne, singularOf } from '../domain/units';

export { singularOf };

// Intl may emit non-breaking or narrow spaces; normalize to a plain space.
const normalizeSpaces = (s: string): string => s.replace(/[  ]/g, ' ');

export function formatAmount(
  value: number,
  measure: Measure,
  currency: AppSettings['currency'],
  locale = 'en',
): string {
  if (measure === 'money') {
    const whole = value % 100 === 0;
    const digits = whole ? 0 : 2;
    return normalizeSpaces(
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(value / 100),
    );
  }
  if (measure === 'minutes') return `${value} min`;
  return String(value);
}

/** A whole number with thousands separators ("1,200"), the same on every device. */
export function groupNumber(value: number): string {
  return value.toLocaleString('en');
}

/**
 * Parses what the user typed. Money returns integer cents (rounded half-up);
 * other measures return whole units. Returns null for empty, non-numeric,
 * non-positive or (for non-money) fractional input.
 */
export function parseAmountInput(text: string, measure: Measure): number | null {
  const trimmed = text.trim();
  // ",50" and ".5" mean 0.50.
  const raw = /^[.,]\d/.test(trimmed) ? `0${trimmed}` : trimmed;
  if (!/^\d[\d.,]*$/.test(raw)) return null;

  const lastComma = raw.lastIndexOf(',');
  const lastDot = raw.lastIndexOf('.');
  const commas = raw.split(',').length - 1;
  const dots = raw.split('.').length - 1;

  let normalized: string;
  if (lastComma >= 0 && lastDot >= 0) {
    // The last separator is the decimal one; the other kind groups thousands.
    const decimalIsComma = lastComma > lastDot;
    const group = decimalIsComma ? '.' : ',';
    const decimalCount = decimalIsComma ? commas : dots;
    if (decimalCount !== 1) return null;
    normalized = raw.split(group).join('').replace(',', '.');
  } else if (commas > 1 || dots > 1) {
    return null;
  } else {
    normalized = raw.replace(',', '.');
  }

  const n = Number(normalized);
  if (!Number.isFinite(n) || n <= 0) return null;

  if (measure === 'money') {
    // Round via the decimal string to avoid binary float artifacts (e.g. 12.555).
    const [intPart, frac = ''] = normalized.split('.');
    const cents = Number(intPart) * 100 + Number((frac + '00').slice(0, 2));
    const roundUp = frac.length > 2 && frac.charCodeAt(2) >= 53; // '5'
    const result = cents + (roundUp ? 1 : 0);
    return result > 0 ? result : null;
  }
  return Number.isInteger(n) ? n : null;
}

/**
 * What a count of `value` is called: "page" for one (the stored singular, else the rule's),
 * "pages" for any other number. Undefined without a (non-blank) unit.
 */
export function unitName(
  value: number,
  unit: string | null | undefined,
  unitOne?: string | null,
): string | undefined {
  const many = unit?.trim();
  if (!many) return undefined;
  return value === 1 ? draftUnitOne({ unit: many, unitOne }) : many;
}

/**
 * An amount with the habit's unit when it counts something ("8 pages", "1 page"). Minutes and money
 * already carry their own unit, and a count habit without a (non-blank) unit stays a bare number.
 */
export function formatAmountUnit(
  value: number,
  measure: Measure,
  currency: AppSettings['currency'],
  unit: string | null | undefined,
  t: TFunction,
  unitOne?: string | null,
): string {
  const amount = formatAmount(value, measure, currency);
  const name = measure === 'count' ? unitName(value, unit, unitOne) : undefined;
  return name ? t('common.amountWithUnit', { amount, unit: name }) : amount;
}

/** The text a stored value is edited as: cents become currency units, whole amounts drop decimals. */
export function amountToEditText(value: number, measure: Measure): string {
  if (measure !== 'money') return String(value);
  return value % 100 === 0 ? String(value / 100) : (value / 100).toFixed(2);
}

/** The label of an amount input: the currency for money, else the unit. */
export function amountLabel(
  measure: Measure,
  currency: AppSettings['currency'],
  t: TFunction,
): string {
  if (measure === 'money') return t('amount.money', { currency });
  return measure === 'minutes' ? t('amount.minutes') : t('amount.count');
}

/** Formats a calendar date in English, independent of the device timezone. */
export function formatISODate(date: ISODate, options: Intl.DateTimeFormatOptions): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en', { ...options, timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}
