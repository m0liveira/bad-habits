import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { ScrollFade } from './ScrollFade';
import { useBottomSpace } from './useBottomSpace';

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
  const bottomSpace = useBottomSpace();
  const padding = { paddingHorizontal: space.xl };
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.fill, { backgroundColor: colors.bg }]}
      testID={testID}
    >
      {scroll ? (
        <ScrollFade>
          <KeyboardAwareScrollView
            bottomOffset={space.xl}
            keyboardShouldPersistTaps="handled"
            style={styles.fill}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[padding, { paddingTop: space.xl, paddingBottom: bottomSpace }]}
          >
            {children}
          </KeyboardAwareScrollView>
        </ScrollFade>
      ) : (
        <View style={[styles.fill, padding]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
