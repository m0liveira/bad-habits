import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAppStore } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

/**
 * `/onboarding?mode=first|replay`. A placeholder until the pages exist: leaving it marks it seen;
 * on a first run (it is the root) Today replaces it, replayed it goes back to where it was opened.
 */
export default function OnboardingRoute() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const markSeen = useAppStore((s) => s.markOnboardingSeen);
  const leave = () => {
    markSeen();
    if (mode === 'replay' && router.canGoBack()) router.back();
    else router.replace('/');
  };
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.xl }}>
        <Text variant="title" accessibilityRole="header">
          {t('onboarding.title')}
        </Text>
        <Button label={t('onboarding.continue')} onPress={leave} />
      </View>
    </Screen>
  );
}
