import { useMemo, useState } from 'react';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { recapYears } from '@/domain/recap';
import { TAB_PATHS } from '@/features/recap/autoOpen';
import { recapInputs } from '@/features/recap/useRecap';
import { useAppStore } from '@/state/store';
import { Button } from '@/ui/Button';
import { FormGroup } from '@/ui/FormGroup';
import { GroupHeader } from '@/ui/GroupHeader';

/**
 * The Year in review card: a row for the latest year with a review and, when there are more, an
 * Earlier years row that opens the others in place. Tab screens stay mounted, so it closes when the
 * person goes to another tab or when there are no earlier years left; it stays open when they come
 * back from a review it opened. No card until a year has a review.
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
  const hasEarlier = earlier.length > 0;
  const pathname = usePathname();
  const [seenPath, setSeenPath] = useState(pathname);
  // Adjusted while rendering (not in an effect): another tab (not Settings itself) or nothing
  // left to show starts the next visit closed.
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    if (pathname !== '/settings' && TAB_PATHS.includes(pathname)) setEarlierOpen(false);
  }
  if (!hasEarlier && earlierOpen) setEarlierOpen(false);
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
      {hasEarlier ? (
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
