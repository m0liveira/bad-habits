import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';

/** Bottom padding that lets the last card clear the floating tab bar. */
export function useBottomSpace(): number {
  const { size, space } = useTheme();
  const insets = useSafeAreaInsets();
  return size.navBarHeight + insets.bottom + space.md + space.xl;
}
