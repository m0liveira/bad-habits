import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useAppStore, type AppSettings } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Field } from '@/ui/Field';
import { Screen } from '@/ui/Screen';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { Text } from '@/ui/Text';
import { EveningCheckRow } from './EveningCheckRow';

const CURRENCIES: { value: AppSettings['currency']; label: string }[] = [
  { value: 'EUR', label: '€ EUR' },
  { value: 'USD', label: '$ USD' },
  { value: 'GBP', label: '£ GBP' },
  { value: 'BRL', label: 'R$ BRL' },
];

export function SettingsScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const settings = useAppStore((s) => s.settings);
  const setSetting = useAppStore((s) => s.setSetting);
  const version = Constants.expoConfig?.version ?? '—';

  return (
    <Screen scroll>
      <View style={{ gap: space.xl, paddingTop: space.lg }}>
        <Text variant="display">{t('settings.title')}</Text>
        <Field label={t('settings.currency')}>
          <SegmentedControl
            accessibilityLabel={t('settings.currency')}
            options={CURRENCIES}
            value={settings.currency}
            onChange={(currency) => setSetting('currency', currency)}
          />
        </Field>
        <Field label={t('settings.weekStart')} helper={t('settings.weekStartCaption')}>
          <SegmentedControl
            accessibilityLabel={t('settings.weekStart')}
            options={[
              { value: 'monday', label: t('settings.monday') },
              { value: 'sunday', label: t('settings.sunday') },
            ]}
            value={settings.weekStart === 0 ? 'sunday' : 'monday'}
            onChange={(day) => setSetting('weekStart', day === 'sunday' ? 0 : 1)}
          />
        </Field>
        <Field label={t('settings.theme')}>
          <SegmentedControl
            accessibilityLabel={t('settings.theme')}
            options={[
              { value: 'system', label: t('settings.system') },
              { value: 'light', label: t('settings.light') },
              { value: 'dark', label: t('settings.dark') },
            ]}
            value={settings.theme}
            onChange={(theme) => setSetting('theme', theme)}
          />
        </Field>
        <EveningCheckRow />
        <View
          accessible
          accessibilityLabel={`${t('settings.about')}: ${t('settings.version')} ${version}`}
        >
          <Text variant="label">{t('settings.about')}</Text>
          <Text variant="caption" color="inkMuted">
            {t('settings.version')} {version}
          </Text>
        </View>
      </View>
    </Screen>
  );
}
