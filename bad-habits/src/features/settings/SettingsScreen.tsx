import { useEffect, useRef } from 'react';
import Constants from 'expo-constants';
import { usePathname, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useAppStore, type AppSettings } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { FormGroup } from '@/ui/FormGroup';
import { Screen } from '@/ui/Screen';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { SlidingText } from '@/ui/SlidingText';
import { Text } from '@/ui/Text';
import { BackupSection } from './BackupSection';
import { EveningCheckRow } from './EveningCheckRow';
import { YearInReviewSection } from './YearInReviewSection';

const CURRENCIES: AppSettings['currency'][] = ['EUR', 'USD', 'GBP', 'BRL'];

export function SettingsScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const settings = useAppStore((s) => s.settings);
  const setSetting = useAppStore((s) => s.setSetting);
  const router = useRouter();
  const pathname = usePathname();
  const version = Constants.expoConfig?.version ?? '—';
  // A double tap would push the replay twice: the second tap is dropped until the route changes
  // (the replay opens, then closes back onto Settings).
  const replaying = useRef(false);
  useEffect(() => {
    replaying.current = false;
  }, [pathname]);
  const replay = () => {
    if (replaying.current) return;
    replaying.current = true;
    router.push({ pathname: '/onboarding', params: { mode: 'replay' } });
  };

  return (
    <Screen scroll>
      <View style={{ gap: space['2xl'] }}>
        <SlidingText variant="display">{t('settings.title')}</SlidingText>
        <FormGroup title={t('settings.preferences')}>
          <Field label={t('settings.currency')}>
            <SegmentedControl
              accessibilityLabel={t('settings.currency')}
              options={CURRENCIES.map((value) => ({
                value,
                label: t(`settings.currencies.${value}`),
              }))}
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
        </FormGroup>
        <FormGroup title={t('settings.reminders')}>
          <EveningCheckRow />
        </FormGroup>
        <YearInReviewSection />
        <FormGroup title={t('settings.yourData')}>
          <BackupSection />
        </FormGroup>
        <FormGroup title={t('settings.about')}>
          <Text
            variant="caption"
            color="inkMuted"
            accessibilityLabel={`${t('settings.version')} ${version}`}
          >
            {t('settings.version')} {version}
          </Text>
          <Button label={t('settings.howItWorks')} tone="secondary" onPress={replay} />
          {/* Development builds only: the gallery holds the UI samples and the mockup data. */}
          {__DEV__ ? (
            <Button
              label="Developer gallery"
              tone="secondary"
              onPress={() => router.push('/dev/gallery')}
            />
          ) : null}
        </FormGroup>
      </View>
    </Screen>
  );
}
