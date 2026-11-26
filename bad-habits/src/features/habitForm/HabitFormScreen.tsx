import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { NAME_MAX_LENGTH, type HabitDraft } from '@/domain/habitForm';
import { useAppStore, useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useErrorText } from './errorText';
import { FormHeader } from './FormHeader';
import { initialDraft } from './initialDraft';
import { KindFields } from './KindFields';
import { KindMeasurePeriod } from './KindMeasurePeriod';
import { PreviewBox } from './PreviewBox';
import { ReminderFields } from './ReminderFields';
import { useHabitForm } from './useHabitForm';

export type HabitFormProps =
  { mode: 'create' } | { mode: 'edit'; habitId: string } | { mode: 'restart'; fromHabitId: string };

/** The first `max` user-perceived characters, so a joined emoji is not cut in half. */
function firstGraphemes(text: string, max: number): string {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (part) => part.segment)
      .slice(0, max)
      .join('');
  }
  return Array.from(text).slice(0, max).join('');
}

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

function HabitFormBody(props: HabitFormProps & { initial: HabitDraft }) {
  const { t } = useTranslation();
  const { size, space } = useTheme();
  const router = useRouter();
  const store = useStoreApi();
  const currency = useAppStore((s) => s.settings.currency);
  const form = useHabitForm(props.initial);
  const { draft, errors } = form;
  const editing = props.mode === 'edit';
  const habitId = props.mode === 'edit' ? props.habitId : null;

  const errorText = useErrorText();
  const saved = useRef(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const save = () => {
    if (saved.current) return;
    if (!form.submitAttempt()) {
      AccessibilityInfo.announceForAccessibility(t('form.fixErrors'));
      return;
    }
    saved.current = true;
    const actions = store.getState();
    try {
      if (habitId) actions.updateHabit(habitId, draft);
      else actions.createHabit(draft);
    } catch {
      // Nothing was kept (the store only updates after the write), so Save can be tried again.
      saved.current = false;
      setSaveFailed(true);
      AccessibilityInfo.announceForAccessibility(t('form.saveFailed'));
      return;
    }
    router.back();
  };
  const leaveToHome = () => router.replace('/');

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
          {saveFailed ? (
            <Text color="behindText" accessibilityLiveRegion="polite">
              {t('form.saveFailed')}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ width: size.touchMin + 2 * space.xl }}>
              <TextField
                label={t('form.emoji')}
                value={draft.emoji}
                onChangeText={(text) => form.set('emoji', firstGraphemes(text, 2))}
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
                error={errorText(errors.name)}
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
          <KindMeasurePeriod draft={draft} readOnly={editing} set={form.set} />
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
