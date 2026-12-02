import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import {
  implementationIntention,
  LONG_TEXT_MAX_LENGTH,
  type DraftErrors,
  type HabitDraft,
} from '@/domain/habitForm';
import { usePermissionNotice } from '@/notifications/usePermissionNotice';
import { useErrorText } from './errorText';
import { useTheme } from '@/theme/ThemeProvider';
import { Field } from '@/ui/Field';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { Touchable } from '@/ui/Touchable';

// Monday first; the days mask is bit 0 = Sunday.
const DAYS = [
  { key: 'mon', bit: 1 },
  { key: 'tue', bit: 2 },
  { key: 'wed', bit: 3 },
  { key: 'thu', bit: 4 },
  { key: 'fri', bit: 5 },
  { key: 'sat', bit: 6 },
  { key: 'sun', bit: 0 },
] as const;

export function ReminderFields(p: {
  draft: HabitDraft;
  errors: DraftErrors;
  onChange(reminder: HabitDraft['reminder']): void;
  onBlurTime(): void;
}) {
  const { t } = useTranslation();
  const { colors, radius, size, space } = useTheme();
  const { reminder } = p.draft;
  // Seven 48dp targets don't fit a 320dp screen: a 32dp circle plus hit slop keeps 48dp.
  const dayCircle = size.touchMin - space.lg;
  const daySlop = (size.touchMin - dayCircle) / 2;
  const intention = implementationIntention(p.draft);
  const errorText = useErrorText();
  const timeError = p.errors['reminder.time'];
  const permission = usePermissionNotice(reminder.enabled);

  return (
    <View style={{ gap: space.lg }}>
      <Field label={t('form.reminder')}>
        <SegmentedControl
          accessibilityLabel={t('form.reminder')}
          value={reminder.enabled ? 'yes' : 'no'}
          options={[
            { value: 'no', label: t('form.no') },
            { value: 'yes', label: t('form.yes') },
          ]}
          onChange={(value) => {
            const enabled = value === 'yes';
            if (enabled && !reminder.enabled) permission.request();
            p.onChange({ ...reminder, enabled });
          }}
        />
      </Field>
      {permission.denied ? (
        <Text variant="caption" color="inkMuted">
          {t('notifications.permissionDenied')}
        </Text>
      ) : null}
      {reminder.enabled ? (
        <>
          <TextField
            label={t('form.time')}
            value={reminder.time}
            placeholder={t('form.timePlaceholder')}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            onChangeText={(time) => p.onChange({ ...reminder, time })}
            onBlur={p.onBlurTime}
            error={errorText(timeError)}
          />
          <Field label={t('form.days')}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                gap: space.sm,
                paddingVertical: daySlop,
              }}
            >
              {DAYS.map(({ key, bit }) => {
                const on = (reminder.daysMask & (1 << bit)) !== 0;
                return (
                  <Touchable
                    key={key}
                    accessibilityRole="checkbox"
                    accessibilityLabel={t(`form.dayNames.${key}`)}
                    accessibilityState={{ checked: on }}
                    minSize={dayCircle}
                    hitSlop={daySlop}
                    onPress={() =>
                      p.onChange({ ...reminder, daysMask: reminder.daysMask ^ (1 << bit) })
                    }
                    style={{
                      width: dayCircle,
                      height: dayCircle,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: radius.pill,
                      backgroundColor: on ? colors.primary : colors.surfaceSunken,
                    }}
                  >
                    <Text variant="label" color={on ? 'onPrimary' : 'inkMuted'}>
                      {t(`form.dayInitials.${key}`)}
                    </Text>
                  </Touchable>
                );
              })}
            </View>
          </Field>
          <TextField
            label={t('form.whenWhere')}
            value={reminder.whenWhere}
            placeholder={t('form.whenWherePlaceholder')}
            onChangeText={(whenWhere) => p.onChange({ ...reminder, whenWhere })}
            maxLength={LONG_TEXT_MAX_LENGTH + 10}
            error={errorText(p.errors['reminder.whenWhere'])}
          />
          {intention ? (
            <Text variant="why" color="inkMuted">
              {t('form.intention', {
                action: intention.action,
                time: intention.time,
                whenWhere: intention.whenWhere ? ` ${intention.whenWhere}` : '',
              })}
            </Text>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
