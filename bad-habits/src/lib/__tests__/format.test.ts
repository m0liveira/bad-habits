import { formatAmount, parseAmountInput } from '../format';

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
