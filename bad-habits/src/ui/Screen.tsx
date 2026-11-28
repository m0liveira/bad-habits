import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';

export function Screen({
  children,
  scroll = false,
  testID,
}: {
  children: ReactNode;
  scroll?: boolean;
  testID?: string;
}) {
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();
  const padding = { paddingHorizontal: space.xl };
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.fill, { backgroundColor: colors.bg }]}
      testID={testID}
    >
      {scroll ? (
        <KeyboardAwareScrollView
          bottomOffset={space.xl}
          keyboardShouldPersistTaps="handled"
          style={styles.fill}
          contentContainerStyle={[padding, { paddingBottom: insets.bottom + space.xl }]}
        >
          {children}
        </KeyboardAwareScrollView>
      ) : (
        <View style={[styles.fill, padding]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
