import type { TFunction } from 'i18next';
import { MAX_LOG_VALUE } from '@/domain/constants';
import type { Measure } from '@/domain/types';
import { parseAmountInput } from '@/lib/format';

/**
 * Reads a typed log amount: its value in storage units, or the kind message to show instead.
 * Every place that logs or edits an entry uses this, so they share the same rules and cap.
 */
export function readLogAmount(
  text: string,
  measure: Measure,
  t: TFunction,
): { value: number; error?: undefined } | { value?: undefined; error: string } {
  const value = parseAmountInput(text, measure);
  if (value === null) return { error: t('errors.amountInvalid') };
  if (value > MAX_LOG_VALUE[measure]) return { error: t('errors.amountTooLarge') };
  return { value };
}
