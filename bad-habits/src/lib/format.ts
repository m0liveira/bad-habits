import type { AppSettings } from '../state/store';
import type { Measure } from '../domain/types';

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

/**
 * Parses what the user typed. Money returns integer cents (rounded half-up);
 * other measures return whole units. Returns null for empty, non-numeric,
 * non-positive or (for non-money) fractional input.
 */
export function parseAmountInput(text: string, measure: Measure): number | null {
  const raw = text.trim();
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
