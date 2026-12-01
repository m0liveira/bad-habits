import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { previewFor, type HabitDraft } from '@/domain/habitForm';
import type { Measure, Period } from '@/domain/types';
import { formatAmount, formatAmountUnit } from '@/lib/format';
import type { AppSettings } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';

const PER = { day: 'form.perDay', week: 'form.perWeek', month: 'form.perMonth' } as const;
const ONCE = { day: 'form.onceDay', week: 'form.onceWeek', month: 'form.onceMonth' } as const;
const LEVEL_UP = {
  day: 'form.levelUpDay',
  week: 'form.levelUpWeek',
  month: 'form.levelUpMonth',
} as const;

/** "6 min/day", "9 pages/day": an amount (with a count habit's unit) and its period. */
export function useAmountPerPeriod() {
  const { t } = useTranslation();
  return (
    value: number,
    measure: Measure,
    period: Period,
    currency: AppSettings['currency'],
    unit?: string | null,
    unitOne?: string | null,
  ) => `${formatAmountUnit(value, measure, currency, unit, t, unitOne)}${t(PER[period])}`;
}

/** The ladder, level-up cadence and rough duration for the draft, updating as it changes. */
export function PreviewBox(p: { draft: HabitDraft; currency: AppSettings['currency'] }) {
  const { t } = useTranslation();
  const { colors, radius, space } = useTheme();
  const perPeriod = useAmountPerPeriod();
  const { draft } = p;
  const preview = previewFor(draft);

  let lines: string[] = [];
  if (draft.kind === 'fixed' && draft.measure === 'check') {
    lines = [t(ONCE[draft.period]), t('form.previewEndless')];
  } else if (preview) {
    const last = preview.ladder.length - 1;
    // The unit is said once, on the last step: "6 → … → 30 min", "9 → … → 30 pages".
    const steps = preview.ladder.map((value, i) =>
      i < last
        ? draft.measure === 'minutes'
          ? String(value)
          : formatAmount(value, draft.measure, p.currency)
        : formatAmountUnit(value, draft.measure, p.currency, draft.unit, t, draft.unitOne),
    );
    const estimate = t('form.estimateWeeks', { count: preview.estimatedWeeks });
    lines = [
      `${steps.join(' → ')}${t(PER[draft.period])}`,
      preview.levelUpEvery > 0
        ? `${t(LEVEL_UP[draft.period], { n: preview.levelUpEvery })} · ${estimate}`
        : estimate,
    ];
  } else if (draft.kind === 'fixed' && draft.endless && (draft.target ?? 0) > 0) {
    lines = [
      perPeriod(
        draft.target ?? 0,
        draft.measure,
        draft.period,
        p.currency,
        draft.unit,
        draft.unitOne,
      ),
      t('form.previewEndless'),
    ];
  } else {
    lines = [t('form.previewEmpty')];
  }

  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: colors.surfaceSunken,
        borderRadius: radius.md,
        padding: space.lg,
        gap: space.xs,
      }}
    >
      <Text variant="overline" color="inkMuted">
        {t('form.preview')}
      </Text>
      {lines.map((line, i) => (
        <Text key={i} variant={i === 0 ? 'label' : 'body'} numeric>
          {line}
        </Text>
      ))}
    </View>
  );
}
