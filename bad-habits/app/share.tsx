import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { HabitFormScreen } from '@/features/habitForm/HabitFormScreen';
import { readShareParam } from '@/features/share/sharePayload';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

/** `badhabits://share?h=…`: the New habit form filled from a shared habit; nothing saves until Save. */
export default function ShareRoute() {
  const { h } = useLocalSearchParams<{ h?: string | string[] }>();
  const param = Array.isArray(h) ? h[0] : h;
  const draft = useMemo(() => (param ? readShareParam(param) : null), [param]);
  // Keyed by the link, so a second link opened over this one starts its own form.
  return draft ? <HabitFormScreen key={param} mode="shared" draft={draft} /> : <UnreadableLink />;
}

function UnreadableLink() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.xl }}>
        <Text accessibilityLiveRegion="polite">{t('share.unreadable')}</Text>
        <Button label={t('share.goToToday')} onPress={() => router.replace('/')} />
      </View>
    </Screen>
  );
}
