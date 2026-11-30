import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  useBottomSheetTimingConfigs,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { useMotion } from './motion';
import { Text } from './Text';

/** Modal bottom sheet: `open` presents it, closing by drag or scrim calls `onClose`. */
export function Sheet(p: { open: boolean; onClose(): void; title?: string; children: ReactNode }) {
  const { colors, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  const ref = useRef<BottomSheetModal>(null);

  // True while the parent wants the sheet open; a dismissal that arrives while
  // it is true came from the user (drag, scrim, back), not from `open` going false.
  const wantsOpen = useRef(p.open);
  const motion = useMotion();
  const animationConfigs = useBottomSheetTimingConfigs({ duration: motion.enter });

  // Only dismiss a sheet this component presented. In @gorhom/bottom-sheet v5, dismiss() on a
  // sheet that never opened leaves it "dismissing" for good, and every later present() is
  // ignored: a sheet that starts closed would never open.
  const presented = useRef(false);

  useEffect(() => {
    wantsOpen.current = p.open;
    if (p.open) {
      presented.current = true;
      ref.current?.present();
    } else if (presented.current) {
      presented.current = false;
      ref.current?.dismiss();
    }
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
      // The sheet lifts itself above the keyboard (inputs must be BottomSheetTextInput). Not
      // 'adjustResize': Android's edge-to-edge window never resizes for the keyboard, and in
      // that mode the library skips its own keyboard offset, leaving the sheet covered.
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustPan"
      animationConfigs={animationConfigs}
      onDismiss={() => {
        presented.current = false;
        if (wantsOpen.current) p.onClose();
      }}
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
