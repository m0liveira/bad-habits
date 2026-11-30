import Slider from '@react-native-community/slider';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { START_PERCENT_MAX, START_PERCENT_MIN, START_PERCENT_STEP } from '@/domain/constants';
import { previewFor, type DraftErrors } from '@/domain/habitForm';
import { formatAmountUnit } from '@/lib/format';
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

const TRACK = 8;
const THUMB = 28;
const THUMB_RING = 3;
const ARROW = 5;

/**
 * The start percent: a tall track and a large thumb with the value in a bubble above it. The
 * drawing sits under a transparent native slider, which keeps dragging and TalkBack native.
 */
function StartSlider(p: {
  label: string;
  percent: number;
  bubble: string;
  spoken: string;
  onChange(percent: number): void;
}) {
  const { colors, radius, size, space } = useTheme();
  const [width, setWidth] = useState(0);
  const [bubbleWidth, setBubbleWidth] = useState(0);
  const [bubbleHeight, setBubbleHeight] = useState(0);
  // Until both are measured the positions are guesses; hidden, so nothing jumps on the first frame.
  const measured = width > 0 && bubbleWidth > 0;
  const fraction = (p.percent - START_PERCENT_MIN) / (START_PERCENT_MAX - START_PERCENT_MIN);
  // The thumb's centre travels between half a thumb from either end, as the native thumb does.
  const thumbX = THUMB / 2 + fraction * Math.max(0, width - THUMB);
  // The bubble follows the thumb but stays inside the track at both ends; its arrow does not.
  const bubbleX = Math.min(Math.max(0, thumbX - bubbleWidth / 2), Math.max(0, width - bubbleWidth));
  const trackTop = (size.touchMin - TRACK) / 2;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View testID="start-bubble" style={{ opacity: measured ? 1 : 0 }}>
        {/* Out of flow, so its own position never changes the room it has (no wrap, no jitter). */}
        <View style={{ height: bubbleHeight }}>
          <View
            testID="start-bubble-box"
            onLayout={(e) => {
              setBubbleWidth(e.nativeEvent.layout.width);
              setBubbleHeight(e.nativeEvent.layout.height);
            }}
            style={{
              position: 'absolute',
              top: 0,
              left: bubbleX,
              backgroundColor: colors.primary,
              borderRadius: radius.sm,
              paddingHorizontal: space.sm,
              paddingVertical: space.xs,
            }}
          >
            {/* The slider's spoken value says the same, so TalkBack skips this. */}
            <Text
              variant="caption"
              color="onPrimary"
              numeric
              numberOfLines={1}
              accessible={false}
              importantForAccessibility="no"
            >
              {p.bubble}
            </Text>
          </View>
        </View>
        <View
          style={{
            marginLeft: thumbX - ARROW,
            width: 0,
            height: 0,
            borderLeftWidth: ARROW,
            borderRightWidth: ARROW,
            borderTopWidth: ARROW,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderTopColor: colors.primary,
          }}
        />
      </View>
      <View style={{ height: size.touchMin }}>
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: trackTop,
            height: TRACK,
            borderRadius: radius.pill,
            backgroundColor: colors.track,
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: trackTop,
            width: thumbX,
            height: TRACK,
            borderRadius: radius.pill,
            backgroundColor: colors.primary,
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: thumbX - THUMB / 2,
            top: (size.touchMin - THUMB) / 2,
            width: THUMB,
            height: THUMB,
            borderRadius: radius.pill,
            borderWidth: THUMB_RING,
            borderColor: colors.surface,
            backgroundColor: colors.primary,
          }}
        />
        <Slider
          accessibilityLabel={p.label}
          accessibilityValue={{ text: p.spoken }}
          minimumValue={START_PERCENT_MIN}
          maximumValue={START_PERCENT_MAX}
          step={START_PERCENT_STEP}
          value={p.percent}
          onValueChange={p.onChange}
          minimumTrackTintColor="transparent"
          maximumTrackTintColor="transparent"
          thumbTintColor="transparent"
          style={{ position: 'absolute', left: 0, right: 0, top: 0, height: size.touchMin }}
        />
      </View>
    </View>
  );
}

/** The fields that depend on the habit's kind: build up, cut down or fixed. */
export function KindFields(p: Props) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const perPeriod = useAmountPerPeriod();
  const errorText = useErrorText();
  const { draft, errors } = p;

  // A cut-down limit is prefilled with 0, so it has no example.
  const example = (field: AmountField): string | undefined =>
    field === 'limit' || draft.measure === 'check'
      ? undefined
      : t(`form.examples.${field}.${draft.measure}`);

  const amount = (field: AmountField, label: string) => (
    <TextField
      label={label}
      placeholder={example(field)}
      value={p.texts[field] ?? ''}
      onChangeText={(text) => p.setAmountText(field, text)}
      onBlur={() => p.blur(field)}
      keyboardType={draft.measure === 'money' ? 'decimal-pad' : 'number-pad'}
      error={errorText(errors[field])}
      required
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
    let spoken: string = t('form.startAtPercent', { percent });
    let bubble: string = spoken;
    if (first !== undefined) {
      const shown = formatAmountUnit(
        first,
        draft.measure,
        p.currency,
        draft.unit,
        t,
        draft.unitOne,
      );
      spoken = t('form.startAtValue', {
        percent,
        amount: perPeriod(
          first,
          draft.measure,
          draft.period,
          p.currency,
          draft.unit,
          draft.unitOne,
        ),
      });
      bubble = t('form.startBubble', { percent, amount: shown });
    }
    return (
      <View style={{ gap: space.lg }}>
        {amount('finalGoal', t('form.finalGoal'))}
        <Field label={t('form.startAt')}>
          <StartSlider
            label={t('form.startAt')}
            percent={percent}
            bubble={bubble}
            spoken={spoken}
            onChange={(value) => p.set('startPercent', value)}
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

  // A yes/no habit is once per period and endless: there is no goal to ask for.
  if (draft.measure === 'check') return null;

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
