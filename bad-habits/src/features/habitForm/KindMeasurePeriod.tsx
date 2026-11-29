import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { allowedMeasures, allowedPeriods, type HabitDraft } from '@/domain/habitForm';
import { Field } from '@/ui/Field';
import { SegmentedControl } from '@/ui/SegmentedControl';

const KIND_KEYS = {
  build_up: 'form.kindBuildUp',
  cut_down: 'form.kindCutDown',
  fixed: 'form.kindFixed',
} as const;
const MEASURE_KEYS = {
  check: 'form.measureCheck',
  count: 'form.measureCount',
  minutes: 'form.measureMinutes',
  money: 'form.measureMoney',
} as const;
const PERIOD_KEYS = {
  day: 'form.periodDay',
  week: 'form.periodWeek',
  month: 'form.periodMonth',
} as const;

/**
 * Kind, measure and period pickers; read-only once the habit exists. `afterMeasure` sits between
 * Measure and Every (the form's Counting field).
 */
export function KindMeasurePeriod(p: {
  draft: HabitDraft;
  readOnly: boolean;
  afterMeasure?: ReactNode;
  set<K extends keyof HabitDraft>(key: K, value: HabitDraft[K]): void;
}) {
  const { t } = useTranslation();
  const { draft } = p;
  return (
    <>
      <Field label={t('form.kind')}>
        <SegmentedControl
          accessibilityLabel={t('form.kind')}
          readOnly={p.readOnly}
          value={draft.kind}
          options={(['build_up', 'cut_down', 'fixed'] as const).map((value) => ({
            value,
            label: t(KIND_KEYS[value]),
          }))}
          onChange={(kind) => p.set('kind', kind)}
        />
      </Field>
      <Field label={t('form.measure')}>
        <SegmentedControl
          accessibilityLabel={t('form.measure')}
          readOnly={p.readOnly}
          value={draft.measure}
          options={allowedMeasures(draft.kind).map((value) => ({
            value,
            label: t(MEASURE_KEYS[value]),
          }))}
          onChange={(measure) => p.set('measure', measure)}
        />
      </Field>
      {p.afterMeasure}
      <Field label={t('form.period')}>
        <SegmentedControl
          accessibilityLabel={t('form.period')}
          readOnly={p.readOnly}
          value={draft.period}
          options={allowedPeriods(draft.kind, draft.measure).map((value) => ({
            value,
            label: t(PERIOD_KEYS[value]),
          }))}
          onChange={(period) => p.set('period', period)}
        />
      </Field>
    </>
  );
}
