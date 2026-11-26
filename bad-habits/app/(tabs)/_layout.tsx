import { Tabs } from 'expo-router';
import { Award, ListChecks, Settings } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

const STROKE = 1.75;

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors, size, typography } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarLabelStyle: typography.label,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.habits'),
          tabBarIcon: ({ color }) => (
            <ListChecks size={size.icon} strokeWidth={STROKE} color={color} />
          ),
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
