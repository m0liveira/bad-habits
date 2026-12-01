import { useMemo, useState } from 'react';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { recapYears } from '@/domain/recap';
import { recapInputs } from '@/features/recap/useRecap';
import { useAppStore } from '@/state/store';
import { Button } from '@/ui/Button';
import { FormGroup } from '@/ui/FormGroup';
import { GroupHeader } from '@/ui/GroupHeader';

/**
 * The Year in review card: a row for the latest year with a review and, when there are more, an
 * Earlier years row that opens the others in place (closed on every visit). No card until a year
 * has a review.
 */
export function YearInReviewSection() {
  const { t } = useTranslation();
  const router = useRouter();
  const bundles = useAppStore((s) => s.bundles);
  const today = useAppStore((s) => s.today);
  const [earlierOpen, setEarlierOpen] = useState(false);
  // Newest first; the closing year already leads from Dec 26 (see `recapYears`).
  const years = useMemo(() => recapYears(recapInputs(bundles, today), today), [bundles, today]);

  const [latest, ...earlier] = years;
  if (latest === undefined) return null;
  const row = (year: number) => (
    <Button
      key={year}
      label={t('recap.settingsYear', { year })}
      tone="secondary"
      onPress={() => router.push(`/recap/${year}` as Href)}
    />
  );
  return (
    <FormGroup title={t('recap.settingsTitle')}>
      {row(latest)}
      {earlier.length > 0 ? (
        <>
          <GroupHeader
            title={t('recap.earlierYears')}
            closed={!earlierOpen}
            onToggle={() => setEarlierOpen((open) => !open)}
          />
          {earlierOpen ? earlier.map(row) : null}
        </>
      ) : null}
    </FormGroup>
  );
}
