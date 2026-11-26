import { useTranslation } from 'react-i18next';
import type { DraftErrorKey } from '@/domain/habitForm';

/** Turns a validation key into its kind, user-facing sentence. */
export function useErrorText(): (key: DraftErrorKey | undefined) => string | undefined {
  const { t } = useTranslation();
  return (key) => (key ? t(`errors.${key}`) : undefined);
}
