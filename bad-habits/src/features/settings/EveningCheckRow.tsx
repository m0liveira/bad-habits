import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Switch, View } from 'react-native';
import { isValidTime } from '@/domain/habitForm';
import { useAppStore } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';

/** On/off switch for the evening check, plus its time while it is on. */
export function EveningCheckRow() {
  const { t } = useTranslation();
  const { colors, size, space } = useTheme();
  const eveningCheck = useAppStore((s) => s.settings.eveningCheck);
  const setSetting = useAppStore((s) => s.setSetting);
  const [time, setTime] = useState(eveningCheck.time);
  const [invalid, setInvalid] = useState(false);

  const commitTime = () => {
    const ok = isValidTime(time);
    setInvalid(!ok);
    if (ok && time !== eveningCheck.time) setSetting('eveningCheck', { ...eveningCheck, time });
  };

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
          onValueChange={(enabled) => setSetting('eveningCheck', { ...eveningCheck, enabled })}
          trackColor={{ true: colors.primary, false: colors.track }}
          thumbColor={colors.surface}
        />
      </View>
      {eveningCheck.enabled ? (
        <TextField
          label={t('settings.eveningCheckTime')}
          value={time}
          placeholder={t('form.timePlaceholder')}
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          onChangeText={setTime}
          onBlur={commitTime}
          error={invalid ? t('errors.timeInvalid') : undefined}
        />
      ) : null}
    </View>
  );
}
