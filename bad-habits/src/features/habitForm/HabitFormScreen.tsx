import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  allowedMeasures,
  allowedPeriods,
  NAME_MAX_LENGTH,
  type HabitDraft,
} from '@/domain/habitForm';
import { useAppStore, useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Screen } from '@/ui/Screen';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { TextField } from '@/ui/TextField';
import { FormHeader } from './FormHeader';
import { initialDraft } from './initialDraft';
import { KindFields } from './KindFields';
import { PreviewBox } from './PreviewBox';
import { ReminderFields } from './ReminderFields';
import { useHabitForm } from './useHabitForm';

export type HabitFormProps =
  { mode: 'create' } | { mode: 'edit'; habitId: string } | { mode: 'restart'; fromHabitId: string };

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

export function HabitFormScreen(props: HabitFormProps) {
  const store = useStoreApi();
  const [initial] = useState<HabitDraft | null>(() => initialDraft(store.getState(), props));
  if (!initial) return null;
  return <HabitFormBody {...props} initial={initial} />;
}

function HabitFormBody(props: HabitFormProps & { initial: HabitDraft }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const store = useStoreApi();
  const currency = useAppStore((s) => s.settings.currency);
  const form = useHabitForm(props.initial);
  const { draft, errors } = form;
  const editing = props.mode === 'edit';
  const habitId = props.mode === 'edit' ? props.habitId : null;

  const error = (key: keyof typeof errors) =>
    errors[key] ? t(`errors.${errors[key]}`) : undefined;

  const save = () => {
    if (!form.submitAttempt()) return;
    const actions = store.getState();
    if (habitId) actions.updateHabit(habitId, draft);
    else actions.createHabit(draft);
    router.back();
  };
  const leaveToHome = () => router.dismissAll();

  const confirmDelete = () => {
    if (!habitId) return;
    Alert.alert(t('form.deleteTitle'), t('form.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          store.getState().deleteHabit(habitId);
          leaveToHome();
        },
      },
    ]);
  };

  return (
    <Screen>
      <FormHeader
        title={t(editing ? 'form.editTitle' : 'form.createTitle')}
        saveDisabled={!form.valid}
        onCancel={() => router.back()}
        onSave={save}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: space.xl, paddingBottom: space['4xl'] }}
        >
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ width: 88 }}>
              <TextField
                label={t('form.emoji')}
                value={draft.emoji}
                onChangeText={(text) => form.set('emoji', Array.from(text).slice(0, 2).join(''))}
                style={{ textAlign: 'center' }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <TextField
                label={t('form.name')}
                value={draft.name}
                onChangeText={(name) => form.set('name', name)}
                onBlur={() => form.blur('name')}
                maxLength={NAME_MAX_LENGTH + 10}
                error={error('name')}
              />
            </View>
          </View>
          <TextField
            label={t('form.why')}
            helper={t('form.whyHelper')}
            value={draft.why}
            onChangeText={(why) => form.set('why', why)}
            multiline
          />
          <Field label={t('form.kind')}>
            <SegmentedControl
              accessibilityLabel={t('form.kind')}
              readOnly={editing}
              value={draft.kind}
              options={(['build_up', 'cut_down', 'fixed'] as const).map((value) => ({
                value,
                label: t(KIND_KEYS[value]),
              }))}
              onChange={(kind) => form.set('kind', kind)}
            />
          </Field>
          <Field label={t('form.measure')}>
            <SegmentedControl
              accessibilityLabel={t('form.measure')}
              readOnly={editing}
              value={draft.measure}
              options={allowedMeasures(draft.kind).map((value) => ({
                value,
                label: t(MEASURE_KEYS[value]),
              }))}
              onChange={(measure) => form.set('measure', measure)}
            />
          </Field>
          <Field label={t('form.period')}>
            <SegmentedControl
              accessibilityLabel={t('form.period')}
              readOnly={editing}
              value={draft.period}
              options={allowedPeriods(draft.kind, draft.measure).map((value) => ({
                value,
                label: t(PERIOD_KEYS[value]),
              }))}
              onChange={(period) => form.set('period', period)}
            />
          </Field>
          <KindFields
            draft={draft}
            texts={form.texts}
            set={form.set}
            setAmountText={form.setAmountText}
            blur={form.blur}
            errors={errors}
            currency={currency}
          />
          <TextField
            label={t('form.identity')}
            placeholder={t('form.identityPlaceholder')}
            value={draft.identity}
            onChangeText={(identity) => form.set('identity', identity)}
          />
          <ReminderFields
            draft={draft}
            errors={errors}
            onChange={(reminder) => form.set('reminder', reminder)}
            onBlurTime={() => form.blur('reminder.time')}
          />
          <PreviewBox draft={draft} currency={currency} />
          {editing && habitId ? (
            <View style={{ gap: space.md }}>
              <Button
                label={t('form.archive')}
                tone="secondary"
                onPress={() => {
                  store.getState().archive(habitId);
                  leaveToHome();
                }}
              />
              <Button label={t('common.delete')} tone="danger" onPress={confirmDelete} />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
