import { Redirect, Tabs } from 'expo-router';
import { Award, House, Settings } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useOnboardingFirstRun } from '@/features/onboarding/OnboardingLaunch';
import { FloatingTabBar } from '@/shell/FloatingTabBar';
import { useTheme } from '@/theme/ThemeProvider';

const STROKE = 1.75;

export default function TabsLayout() {
  const { t } = useTranslation();
  const { size } = useTheme();
  // On a first run onboarding takes the tabs' place as the root; Today mounts once it is left.
  if (useOnboardingFirstRun()) {
    return <Redirect href={{ pathname: '/onboarding', params: { mode: 'first' } }} />;
  }
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.today'),
          tabBarIcon: ({ color }) => <House size={size.icon} strokeWidth={STROKE} color={color} />,
        }}
      />
      <Tabs.Screen
        name="completed"
        options={{
          title: t('tabs.completed'),
          tabBarIcon: ({ color }) => <Award size={size.icon} strokeWidth={STROKE} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tabs.settings'),
          tabBarIcon: ({ color }) => (
            <Settings size={size.icon} strokeWidth={STROKE} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
