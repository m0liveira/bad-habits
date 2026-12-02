import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useRouter } from 'expo-router';
import {
  LONG_TEXT_MAX_LENGTH,
  NAME_MAX_LENGTH,
  UNIT_MAX_LENGTH,
  type HabitDraft,
} from '@/domain/habitForm';
import { useAppStore, useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Field } from '@/ui/Field';
import { ReadOnlyValue } from '@/ui/ReadOnlyValue';
import { Screen } from '@/ui/Screen';
import { ScrollFade } from '@/ui/ScrollFade';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useErrorText } from './errorText';
import { FormGroup } from '@/ui/FormGroup';
import { FormHeader } from './FormHeader';
import { IconPicker } from './IconPicker';
import { IdentityField } from './IdentityField';
import { initialDraft } from './initialDraft';
import { KindFields } from './KindFields';
import { KindMeasurePeriod } from './KindMeasurePeriod';
import { PreviewBox } from './PreviewBox';
import { ReminderFields } from './ReminderFields';
import { useHabitForm } from './useHabitForm';

/**
 * `shared` starts from a draft that came in by link and saves like `create`. `restart` starts a
 * finished habit again: the same habit, so its name is locked too.
 */
export type HabitFormProps =
  | { mode: 'create' }
  | { mode: 'shared'; draft: HabitDraft }
  | { mode: 'edit'; habitId: string }
  | { mode: 'restart'; fromHabitId: string };

export function HabitFormScreen(props: HabitFormProps) {
  const store = useStoreApi();
  const [initial] = useState<HabitDraft | null>(() => initialDraft(store.getState(), props));
  const { t } = useTranslation();
  if (!initial) {
    return (
      <Screen>
        <Text>{t('detail.notFound')}</Text>
      </Screen>
    );
  }
  return <HabitFormBody {...props} initial={initial} />;
}

const TITLES = {
  create: 'form.createTitle',
  shared: 'form.createTitle',
  edit: 'form.editTitle',
  restart: 'form.restartTitle',
} as const;

function HabitFormBody(props: HabitFormProps & { initial: HabitDraft }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const store = useStoreApi();
  const currency = useAppStore((s) => s.settings.currency);
  const form = useHabitForm(props.initial);
  const { draft, errors } = form;
  const restarting = props.mode === 'restart';
  const habitId = props.mode === 'edit' ? props.habitId : null;

  const leaveToHome = () => router.replace('/');
  // A link opened while the app was closed starts on this form with nothing behind it.
  const leave = () =>
    props.mode === 'shared' && !router.canGoBack() ? leaveToHome() : router.back();

  const errorText = useErrorText();
  const saved = useRef(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [archiveFailed, setArchiveFailed] = useState(false);

  const save = () => {
    if (saved.current) return;
    if (!form.submitAttempt()) {
      AccessibilityInfo.announceForAccessibility(t('form.fixErrors'));
      return;
    }
    saved.current = true;
    const actions = store.getState();
    try {
      if (props.mode === 'edit') actions.updateHabit(props.habitId, draft);
      else if (props.mode === 'restart') actions.restartHabit(props.fromHabitId, draft);
      else actions.createHabit(draft);
    } catch {
      // Nothing was kept (the store only updates after the write), so Save can be tried again.
      saved.current = false;
      setSaveFailed(true);
      AccessibilityInfo.announceForAccessibility(t('form.saveFailed'));
      return;
    }
    // A restarted habit is back on Today, no longer on the shelf the form was opened from.
    if (restarting) leaveToHome();
    else leave();
  };

  const archived = useRef(false);
  const archiveHabit = () => {
    if (!habitId || archived.current) return;
    archived.current = true;
    setConfirmingArchive(false);
    try {
      store.getState().archive(habitId);
    } catch {
      // Nothing was kept, so Archive can be tried again.
      archived.current = false;
      setArchiveFailed(true);
      AccessibilityInfo.announceForAccessibility(t('form.archiveFailed'));
      return;
    }
    leaveToHome();
  };

  const deleteHabit = () => {
    if (!habitId) return;
    setConfirmingDelete(false);
    store.getState().deleteHabit(habitId);
    leaveToHome();
  };

  return (
    <Screen>
      <FormHeader title={t(TITLES[props.mode])} onCancel={leave} onSave={save} />
      {/* Scrolls the focused field above the keyboard; Android's edge-to-edge window no longer
          resizes for it, so a plain ScrollView left fields hidden behind the keyboard. */}
      <ScrollFade bleed={space.xl}>
        <KeyboardAwareScrollView
          bottomOffset={space.xl}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            gap: space.lg,
            paddingTop: space.xl,
            paddingBottom: space['4xl'],
          }}
        >
          {saveFailed ? (
            <Text color="error" accessibilityLiveRegion="polite">
              {t('form.saveFailed')}
            </Text>
          ) : null}
          {archiveFailed ? (
            <Text color="error" accessibilityLiveRegion="polite">
              {t('form.archiveFailed')}
            </Text>
          ) : null}
          <FormGroup title={t('form.groupAbout')}>
            <IconPicker
              name={draft.name}
              value={draft.icon}
              onChange={(icon) => form.set('icon', icon)}
            />
            {restarting ? (
              <Field label={t('form.name')}>
                <ReadOnlyValue
                  label={t('form.name')}
                  value={draft.name}
                  note={t('form.nameReadOnly')}
                />
              </Field>
            ) : (
              <TextField
                label={t('form.name')}
                placeholder={t('form.namePlaceholder')}
                value={draft.name}
                onChangeText={(name) => form.set('name', name)}
                onBlur={() => form.blur('name')}
                maxLength={NAME_MAX_LENGTH + 10}
                error={errorText(errors.name)}
                required
              />
            )}
            <TextField
              label={t('form.why')}
              placeholder={t('form.whyPlaceholder')}
              helper={t('form.whyHelper')}
              value={draft.why}
              onChangeText={(why) => form.set('why', why)}
              onBlur={() => form.blur('why')}
              maxLength={LONG_TEXT_MAX_LENGTH + 10}
              error={errorText(errors.why)}
              multiline
            />
          </FormGroup>
          <FormGroup title={t('form.groupGoal')}>
            <KindMeasurePeriod
              draft={draft}
              readOnly={habitId !== null || restarting}
              set={form.set}
              afterMeasure={
                draft.measure === 'count' ? (
                  <>
                    <TextField
                      label={t('form.unit')}
                      placeholder={t('form.unitPlaceholder')}
                      value={draft.unit}
                      onChangeText={(unit) => form.set('unit', unit)}
                      onBlur={() => form.blur('unit')}
                      maxLength={UNIT_MAX_LENGTH + 10}
                      error={errorText(errors.unit)}
                      required
                    />
                    <TextField
                      label={t('form.unitOne')}
                      placeholder={t('form.unitOnePlaceholder')}
                      value={draft.unitOne}
                      onChangeText={(unitOne) => form.set('unitOne', unitOne)}
                      onBlur={() => form.blur('unitOne')}
                      maxLength={UNIT_MAX_LENGTH + 10}
                      error={errorText(errors.unitOne)}
                      required
                    />
                  </>
                ) : null
              }
            />
            <KindFields
              draft={draft}
              texts={form.texts}
              set={form.set}
              setAmountText={form.setAmountText}
              blur={form.blur}
              errors={errors}
              currency={currency}
            />
            <PreviewBox draft={draft} currency={currency} />
          </FormGroup>
          <FormGroup title={t('form.groupIdentity')}>
            <IdentityField
              value={draft.identity}
              onChange={(identity) => form.set('identity', identity)}
              error={errorText(errors.identity)}
            />
          </FormGroup>
          <FormGroup title={t('form.groupReminder')}>
            <ReminderFields
              draft={draft}
              errors={errors}
              onChange={(reminder) => form.set('reminder', reminder)}
              onBlurTime={() => form.blur('reminder.time')}
            />
          </FormGroup>
          {habitId ? (
            <View style={{ gap: space.md }}>
              <Button
                label={t('form.archive')}
                tone="secondary"
                onPress={() => setConfirmingArchive(true)}
              />
              <Button
                label={t('common.delete')}
                tone="danger"
                onPress={() => setConfirmingDelete(true)}
              />
            </View>
          ) : null}
        </KeyboardAwareScrollView>
      </ScrollFade>
      <ConfirmDialog
        open={confirmingArchive}
        title={t('form.archiveTitle')}
        body={t('form.archiveBody')}
        cancelLabel={t('common.cancel')}
        confirmLabel={t('form.archive')}
        onCancel={() => setConfirmingArchive(false)}
        onConfirm={archiveHabit}
      />
      <ConfirmDialog
        open={confirmingDelete}
        title={t('form.deleteTitle')}
        body={t('form.deleteBody')}
        cancelLabel={t('common.cancel')}
        confirmLabel={t('common.delete')}
        destructive
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={deleteHabit}
      />
    </Screen>
  );
}
