import { t } from 'i18next';
import { initI18n } from '@/i18n';
import {
  amountLabel,
  amountToEditText,
  formatAmount,
  formatAmountUnit,
  formatISODate,
  groupNumber,
  parseAmountInput,
  singularOf,
  unitName,
} from '../format';

initI18n();

describe('unitName', () => {
  it('falls back to the rule for a blank singular', () => {
    expect(unitName(1, 'pages', '  ')).toBe('page');
    expect(unitName(1, 'pages', '')).toBe('page');
    expect(unitName(1, 'pages', null)).toBe('page');
    expect(unitName(1, 'glasses', ' glass ')).toBe('glass');
    expect(unitName(2, 'pages', 'page')).toBe('pages');
    expect(unitName(1, '  ', 'page')).toBeUndefined();
  });
});

describe('groupNumber', () => {
  it('groups thousands with commas', () => {
    expect(groupNumber(0)).toBe('0');
    expect(groupNumber(999)).toBe('999');
    expect(groupNumber(1234)).toBe('1,234');
    expect(groupNumber(1234567)).toBe('1,234,567');
  });
});

describe('formatAmount', () => {
  it('formats money cents, dropping decimals when whole', () => {
    expect(formatAmount(1429, 'money', 'EUR')).toBe('€14.29');
    expect(formatAmount(10000, 'money', 'EUR')).toBe('€100');
  });

  it('formats minutes and counts', () => {
    expect(formatAmount(6, 'minutes', 'EUR')).toBe('6 min');
    expect(formatAmount(3, 'count', 'EUR')).toBe('3');
    expect(formatAmount(1, 'check', 'EUR')).toBe('1');
  });
});

describe('parseAmountInput', () => {
  it('reads a leading separator as a leading zero', () => {
    expect(parseAmountInput(',50', 'money')).toBe(50);
    expect(parseAmountInput('.5', 'money')).toBe(50);
    expect(parseAmountInput(',5', 'minutes')).toBeNull();
    expect(parseAmountInput(',', 'money')).toBeNull();
    expect(parseAmountInput('.', 'money')).toBeNull();
  });

  it('parses money into cents with either decimal separator', () => {
    expect(parseAmountInput('12,50', 'money')).toBe(1250);
    expect(parseAmountInput('12.50', 'money')).toBe(1250);
    expect(parseAmountInput(' 12 ', 'money')).toBe(1200);
    expect(parseAmountInput('1.234,50', 'money')).toBe(123450);
    expect(parseAmountInput('1,234.50', 'money')).toBe(123450);
  });

  it('rounds money to the nearest cent', () => {
    expect(parseAmountInput('12,555', 'money')).toBe(1256);
  });

  it('rejects empty, non-positive and non-numeric input', () => {
    expect(parseAmountInput('0', 'money')).toBeNull();
    expect(parseAmountInput('-3', 'money')).toBeNull();
    expect(parseAmountInput('', 'money')).toBeNull();
    expect(parseAmountInput('   ', 'money')).toBeNull();
    expect(parseAmountInput('abc', 'money')).toBeNull();
    expect(parseAmountInput('1,2,3', 'money')).toBeNull();
  });

  it('keeps whole units for non-money measures', () => {
    expect(parseAmountInput('7.5', 'minutes')).toBeNull();
    expect(parseAmountInput('3', 'count')).toBe(3);
    expect(parseAmountInput('20', 'minutes')).toBe(20);
  });
});

describe('amountToEditText', () => {
  it('shows money cents in currency units, dropping decimals when whole', () => {
    expect(amountToEditText(1429, 'money')).toBe('14.29');
    expect(amountToEditText(1450, 'money')).toBe('14.50');
    expect(amountToEditText(10000, 'money')).toBe('100');
  });

  it('keeps other measures as they are', () => {
    expect(amountToEditText(30, 'minutes')).toBe('30');
    expect(amountToEditText(3, 'count')).toBe('3');
  });
});

describe('amountLabel', () => {
  it('names the currency for money and the unit otherwise', () => {
    expect(amountLabel('money', 'BRL', t)).toBe('Amount (BRL)');
    expect(amountLabel('minutes', 'EUR', t)).toBe('Minutes');
    expect(amountLabel('count', 'EUR', t)).toBe('Count');
    expect(amountLabel('check', 'EUR', t)).toBe('Count');
  });
});

describe('formatISODate', () => {
  it('formats dates without depending on the device timezone', () => {
    expect(formatISODate('2026-11-26', { weekday: 'long', month: 'short', day: 'numeric' })).toBe(
      'Thursday, Nov 26',
    );
  });
});

describe('formatAmountUnit', () => {
  it('adds the unit to count amounts', () => {
    expect(formatAmountUnit(8, 'count', 'EUR', 'pages', t)).toBe('8 pages');
    expect(formatAmountUnit(8, 'count', 'EUR', ' pages ', t)).toBe('8 pages');
  });

  it('treats a blank or missing unit as no unit', () => {
    expect(formatAmountUnit(8, 'count', 'EUR', '   ', t)).toBe('8');
    expect(formatAmountUnit(8, 'count', 'EUR', null, t)).toBe('8');
    expect(formatAmountUnit(8, 'count', 'EUR', undefined, t)).toBe('8');
  });

  it('leaves minutes and money untouched', () => {
    expect(formatAmountUnit(8, 'minutes', 'EUR', 'pages', t)).toBe('8 min');
    expect(formatAmountUnit(800, 'money', 'EUR', 'pages', t)).toBe('€8');
  });

  it('names one with the singular and every other amount with the plural', () => {
    expect(formatAmountUnit(1, 'count', 'EUR', 'pages', t)).toBe('1 page');
    expect(formatAmountUnit(2, 'count', 'EUR', 'pages', t)).toBe('2 pages');
    expect(formatAmountUnit(0, 'count', 'EUR', 'pages', t)).toBe('0 pages');
    expect(formatAmountUnit(1, 'count', 'EUR', 'glasses', t, 'glass')).toBe('1 glass');
    expect(formatAmountUnit(2, 'count', 'EUR', 'glasses', t, 'glass')).toBe('2 glasses');
  });

  it('falls back to the rule when the stored singular is missing or blank', () => {
    expect(formatAmountUnit(1, 'count', 'EUR', 'pages', t, null)).toBe('1 page');
    expect(formatAmountUnit(1, 'count', 'EUR', 'pages', t, '  ')).toBe('1 page');
  });

  it('ignores the singular of other measures', () => {
    expect(formatAmountUnit(1, 'minutes', 'EUR', 'pages', t, 'page')).toBe('1 min');
    expect(formatAmountUnit(100, 'money', 'EUR', 'pages', t, 'page')).toBe('€1');
    expect(formatAmountUnit(1, 'count', 'EUR', null, t, 'page')).toBe('1');
  });
});

describe('singularOf', () => {
  it.each([
    ['pages', 'page'],
    ['times', 'time'],
    ['class', 'class'],
    ['s', 's'],
    [' pages ', 'page'],
    ['push-ups', 'push-up'],
    ['water', 'water'],
    ['', ''],
  ])('turns "%s" into "%s"', (many, one) => {
    expect(singularOf(many)).toBe(one);
  });
});
