import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Switch, View } from 'react-native';
import { isValidTime } from '@/domain/habitForm';
import { usePermissionNotice } from '@/notifications/usePermissionNotice';
import { useAppStore, useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';

/** On/off switch for the evening check, plus its time while it is on. */
export function EveningCheckRow() {
  const { t } = useTranslation();
  const { colors, size, space } = useTheme();
  const eveningCheck = useAppStore((s) => s.settings.eveningCheck);
  const setSetting = useAppStore((s) => s.setSetting);
  const replacements = useAppStore((s) => s.replacements);
  const permission = usePermissionNotice(eveningCheck.enabled);
  return (
    <View style={{ gap: space.md }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: size.touchMin,
        }}
      >
        <View style={{ flex: 1, paddingRight: space.md }}>
          <Text variant="label">{t('settings.eveningCheck')}</Text>
          <Text variant="caption" color="inkMuted">
            {t('settings.eveningCheckCaption')}
          </Text>
        </View>
        <Switch
          accessibilityLabel={t('settings.eveningCheck')}
          value={eveningCheck.enabled}
          onValueChange={(enabled) => {
            if (enabled) permission.request();
            setSetting('eveningCheck', { ...eveningCheck, enabled });
          }}
          trackColor={{ true: colors.primary, false: colors.track }}
          thumbColor={eveningCheck.enabled ? colors.surface : colors.inkMuted}
        />
      </View>
      {permission.denied ? (
        <Text variant="caption" color="inkMuted">
          {t('notifications.permissionDenied')}
        </Text>
      ) : null}
      {eveningCheck.enabled ? <TimeField key={replacements} /> : null}
    </View>
  );
}

/**
 * Edits the time as text; it starts from the stored value each time the row reopens or the data is
 * replaced.
 */
function TimeField() {
  const { t } = useTranslation();
  const eveningCheck = useAppStore((s) => s.settings.eveningCheck);
  const setSetting = useAppStore((s) => s.setSetting);
  const [time, setTime] = useState(eveningCheck.time);
  const [invalid, setInvalid] = useState(false);
  const store = useStoreApi();
  const replacements = useAppStore((s) => s.replacements);

  const commit = () => {
    // The blur of a field being taken away: what it holds was typed over data that is gone.
    if (store.getState().replacements !== replacements) return;
    const ok = isValidTime(time);
    setInvalid(!ok);
    if (ok && time !== eveningCheck.time) setSetting('eveningCheck', { ...eveningCheck, time });
  };

  return (
    <TextField
      label={t('settings.eveningCheckTime')}
      value={time}
      placeholder={t('form.timePlaceholder')}
      keyboardType="numbers-and-punctuation"
      maxLength={5}
      onChangeText={(text) => {
        setTime(text);
        setInvalid(false);
      }}
      onBlur={commit}
      error={invalid ? t('errors.timeInvalid') : undefined}
    />
  );
}
