import type { ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

/** Shadow for floating surfaces (nav bar, snackbar): soft in light, none in dark (borders do the work). */
export function useLift(): ViewStyle {
  const { colors, scheme } = useTheme();
  if (scheme === 'dark') return { elevation: 0, shadowOpacity: 0 };
  return {
    elevation: 6,
    shadowColor: colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  };
}
