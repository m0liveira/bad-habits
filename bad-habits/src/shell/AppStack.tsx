import { Stack } from 'expo-router';
import { useTheme } from '@/theme/ThemeProvider';

/** The root stack: tabs, the habit detail, and the modal routes (including a shared habit's link and the year in review). Must render inside ThemeProvider. */
export function AppStack() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="habit/new" options={{ presentation: 'modal' }} />
      <Stack.Screen name="habit/[id]/edit" options={{ presentation: 'modal' }} />
      <Stack.Screen name="habit/[id]/finish" options={{ presentation: 'modal' }} />
      <Stack.Screen name="share" options={{ presentation: 'modal' }} />
      <Stack.Screen
        name="recap/[year]"
        options={{ presentation: 'fullScreenModal', animation: 'fade' }}
      />
      {/* First run: a plain root screen; replayed from Settings: a full-screen modal over it. */}
      <Stack.Screen
        name="onboarding"
        options={({ route }) =>
          (route.params as { mode?: string } | undefined)?.mode === 'replay'
            ? { presentation: 'fullScreenModal' }
            : {}
        }
      />
    </Stack>
  );
}
