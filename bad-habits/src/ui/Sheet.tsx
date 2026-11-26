import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

/** Modal bottom sheet: `open` presents it, closing by drag or scrim calls `onClose`. */
export function Sheet(p: { open: boolean; onClose(): void; title?: string; children: ReactNode }) {
  const { colors, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  const ref = useRef<BottomSheetModal>(null);

  useEffect(() => {
    if (p.open) ref.current?.present();
    else ref.current?.dismiss();
  }, [p.open]);

  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        style={[props.style, { backgroundColor: colors.scrim }]}
        opacity={1}
      />
    ),
    [colors.scrim],
  );

  return (
    <BottomSheetModal
      ref={ref}
      enableDynamicSizing
      onDismiss={p.onClose}
      backdropComponent={backdrop}
      backgroundStyle={{
        backgroundColor: colors.surface,
        borderTopLeftRadius: radius.lg,
        borderTopRightRadius: radius.lg,
        ...Platform.select({
          android: { elevation: 8 },
          default: {
            shadowColor: colors.ink,
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.12,
            shadowRadius: 24,
          },
        }),
      }}
      handleIndicatorStyle={{ backgroundColor: colors.border }}
    >
      <BottomSheetView
        style={{
          paddingHorizontal: space.xl,
          paddingTop: space.sm,
          paddingBottom: insets.bottom + space.xl,
          gap: space.lg,
        }}
      >
        {p.title ? (
          <View accessibilityRole="header">
            <Text variant="heading">{p.title}</Text>
          </View>
        ) : null}
        {p.children}
      </BottomSheetView>
    </BottomSheetModal>
  );
}
