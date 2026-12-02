import { en } from '../en';
import { initI18n } from '..';
import { t } from 'i18next';
import type { DraftErrorKey } from '../../domain/habitForm';

const ERROR_KEYS: Record<DraftErrorKey, true> = {
  nameRequired: true,
  nameTooLong: true,
  unitRequired: true,
  unitOneRequired: true,
  unitTooLong: true,
  comboNotAllowed: true,
  goalPositive: true,
  startPercentRange: true,
  baselineAboveLimit: true,
  limitNonNegative: true,
  targetPositive: true,
  finalTotalAboveTarget: true,
  timeInvalid: true,
  goalTooLarge: true,
  textTooLong: true,
};

function collect(node: unknown, prefix: string, out: [string, string][]): [string, string][] {
  if (typeof node === 'string') out.push([prefix, node]);
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) collect(v, prefix ? `${prefix}.${k}` : k, out);
  }
  return out;
}

describe('en resources', () => {
  it('has an errors key for every DraftErrorKey', () => {
    for (const key of Object.keys(ERROR_KEYS)) {
      expect(en.errors).toHaveProperty(key);
    }
  });

  it('uses no exclamation marks outside celebrations', () => {
    const entries = collect(en, '', []).filter(
      ([key]) =>
        key.startsWith('moments.after') ||
        key.startsWith('notifications.') ||
        key.startsWith('errors.'),
    );
    expect(entries.length).toBeGreaterThan(0);
    for (const [key, value] of entries) {
      expect([key, value.includes('!')]).toEqual([key, false]);
    }
  });
});

describe('initI18n', () => {
  it('is idempotent and resolves keys, plurals and interpolation', () => {
    initI18n();
    initI18n();
    expect(t('moments.counterReset')).toBe(
      'Fresh start on this level. One good day gets you going.',
    );
    expect(t('moments.counterReset', { context: 'week' })).toBe(
      'Fresh start on this level. One good week gets you going.',
    );
    expect(t('notifications.eveningCheck', { count: 1 })).toBe('1 habit left today.');
    expect(t('notifications.eveningCheck', { count: 2 })).toBe('2 habits left today.');
    expect(t('form.intention', { action: 'read', time: '21:00', whenWhere: ' after dinner' })).toBe(
      'I will read at 21:00 after dinner.',
    );
    expect(t('moments.levelUpTitle', { level: 2, target: '12 min', context: 'week' })).toBe(
      'Level 2: 12 min a week',
    );
  });
});
