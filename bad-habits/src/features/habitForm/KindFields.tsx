import Slider from '@react-native-community/slider';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { START_PERCENT_MAX, START_PERCENT_MIN, START_PERCENT_STEP } from '@/domain/constants';
import { previewFor, type DraftErrors } from '@/domain/habitForm';
import type { AppSettings } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Field } from '@/ui/Field';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useErrorText } from './errorText';
import { useAmountPerPeriod } from './PreviewBox';
import type { AmountField, HabitFormApi } from './useHabitForm';

type Props = Pick<HabitFormApi, 'draft' | 'texts' | 'set' | 'setAmountText' | 'blur'> & {
  errors: DraftErrors;
  currency: AppSettings['currency'];
};

/** The fields that depend on the habit's kind: build up, cut down or fixed. */
export function KindFields(p: Props) {
  const { t } = useTranslation();
  const { colors, space } = useTheme();
  const perPeriod = useAmountPerPeriod();
  const errorText = useErrorText();
  const { draft, errors } = p;

  const amount = (field: AmountField, label: string) => (
    <TextField
      label={label}
      value={p.texts[field] ?? ''}
      onChangeText={(text) => p.setAmountText(field, text)}
      onBlur={() => p.blur(field)}
      keyboardType={draft.measure === 'money' ? 'decimal-pad' : 'number-pad'}
      error={errorText(errors[field])}
    />
  );

  if (draft.kind === 'build_up' && draft.startTarget !== undefined) {
    // After a level up the ladder starts where the habit is now, so there is no start to pick.
    return (
      <View style={{ gap: space.lg }}>
        {amount('finalGoal', t('form.finalGoal'))}
        <Text variant="caption" color="inkMuted">
          {t('form.continuesFromLevel')}
        </Text>
      </View>
    );
  }

  if (draft.kind === 'build_up') {
    const percent = draft.startPercent ?? START_PERCENT_MIN;
    const first = previewFor(draft)?.ladder[0];
    const startLabel =
      first === undefined
        ? t('form.startAtPercent', { percent })
        : t('form.startAtValue', {
            percent,
            amount: perPeriod(first, draft.measure, draft.period, p.currency),
          });
    return (
      <View style={{ gap: space.lg }}>
        {amount('finalGoal', t('form.finalGoal'))}
        <Field label={t('form.startAt')} helper={startLabel}>
          <Slider
            accessibilityLabel={t('form.startAt')}
            accessibilityValue={{ text: startLabel }}
            minimumValue={START_PERCENT_MIN}
            maximumValue={START_PERCENT_MAX}
            step={START_PERCENT_STEP}
            value={percent}
            onValueChange={(value) => p.set('startPercent', value)}
            minimumTrackTintColor={colors.primary}
            maximumTrackTintColor={colors.track}
            thumbTintColor={colors.primary}
          />
        </Field>
      </View>
    );
  }

  if (draft.kind === 'cut_down') {
    return (
      <View style={{ gap: space.lg }}>
        {amount('baseline', t('form.baseline'))}
        {amount('limit', t('form.limit'))}
      </View>
    );
  }

  const endless = draft.endless ?? true;
  return (
    <View style={{ gap: space.lg }}>
      {amount('target', t('form.target'))}
      <Field label={t('form.horizon')}>
        <SegmentedControl
          accessibilityLabel={t('form.horizon')}
          value={endless ? 'endless' : 'until'}
          options={[
            { value: 'endless', label: t('form.endless') },
            { value: 'until', label: t('form.until') },
          ]}
          onChange={(value) => p.set('endless', value === 'endless')}
        />
      </Field>
      {endless ? null : amount('finalTotal', t('form.finalTotal'))}
    </View>
  );
}
