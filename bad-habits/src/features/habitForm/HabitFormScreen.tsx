import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Alert, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useRouter } from 'expo-router';
import { NAME_MAX_LENGTH, UNIT_MAX_LENGTH, type HabitDraft } from '@/domain/habitForm';
import { isHabitIcon, suggestIcons, UNKNOWN_ICON } from '@/domain/icons';
import { useAppStore, useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { HabitIcon } from '@/ui/HabitIcon';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { Touchable } from '@/ui/Touchable';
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

const ICON_CHOICES = 6;

/** Icons suggested for the name, with the chosen one kept in view even when it is not suggested. */
function iconChoices(name: string, icon: string): string[] {
  const suggested: string[] = suggestIcons(name, ICON_CHOICES);
  const chosen = icon !== UNKNOWN_ICON && isHabitIcon(icon) && !suggested.includes(icon);
  return chosen ? [icon, ...suggested.slice(0, ICON_CHOICES - 1)] : suggested;
}

/** Temporary icon row: a few suggestions to pick from (the full picker comes later). */
function IconChoices(p: {
  icon: string;
  name: string;
  error?: string;
  onPick(icon: string): void;
}) {
  const { t } = useTranslation();
  const { colors, radius, space } = useTheme();
  return (
    <Field label={t('form.icon')} error={p.error}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('form.icon')}
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}
      >
        {iconChoices(p.name, p.icon).map((key) => {
          const checked = key === p.icon;
          return (
            <Touchable
              key={key}
              accessibilityRole="radio"
              accessibilityLabel={key.replace(/-/g, ' ')}
              accessibilityState={{ checked }}
              onPress={() => p.onPick(key)}
              style={{
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: radius.md,
                borderWidth: 2,
                borderColor: checked ? colors.primary : 'transparent',
              }}
            >
              <HabitIcon icon={key} />
            </Touchable>
          );
        })}
      </View>
    </Field>
  );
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
  const { space } = useTheme();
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
      {/* Scrolls the focused field above the keyboard; Android's edge-to-edge window no longer
          resizes for it, so a plain ScrollView left fields hidden behind the keyboard. */}
      <KeyboardAwareScrollView
        bottomOffset={space.xl}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: space.xl, paddingBottom: space['4xl'] }}
      >
        {saveFailed ? (
          <Text color="behindText" accessibilityLiveRegion="polite">
            {t('form.saveFailed')}
          </Text>
        ) : null}
        <TextField
          label={t('form.name')}
          value={draft.name}
          onChangeText={(name) => form.set('name', name)}
          onBlur={() => form.blur('name')}
          maxLength={NAME_MAX_LENGTH + 10}
          error={errorText(errors.name)}
        />
        <IconChoices
          icon={draft.icon}
          name={draft.name}
          error={errorText(errors.icon)}
          onPick={(icon) => form.set('icon', icon)}
        />
        <TextField
          label={t('form.why')}
          helper={t('form.whyHelper')}
          value={draft.why}
          onChangeText={(why) => form.set('why', why)}
          multiline
        />
        <KindMeasurePeriod draft={draft} readOnly={editing} set={form.set} />
        {draft.measure === 'count' ? (
          <TextField
            label={t('form.unit')}
            placeholder={t('form.unitPlaceholder')}
            value={draft.unit}
            onChangeText={(unit) => form.set('unit', unit)}
            onBlur={() => form.blur('unit')}
            maxLength={UNIT_MAX_LENGTH + 10}
            error={errorText(errors.unit)}
          />
        ) : null}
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
      </KeyboardAwareScrollView>
    </Screen>
  );
}
