import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Platform, useWindowDimensions, View } from 'react-native';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetView,
  useBottomSheetTimingConfigs,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { useMotion } from './motion';
import { SlidingText } from './SlidingText';
import type { KeepInViewScrollProps } from './useKeepInView';

/** Height of the keyboard while it is shown, from the same events the sheet library lifts by. */
function useKeyboardHeight(active: boolean): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!active) return;
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => setHeight(e.endCoordinates.height),
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setHeight(0),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, [active]);
  return active ? height : 0;
}

/**
 * Modal bottom sheet: `open` presents it, closing by drag or scrim calls `onClose`. With
 * `scroll`, the content scrolls once it is taller than the room above the keyboard (the sheet
 * still sizes to short content). Pass the props of `useKeepInView()` to keep a focused field in view.
 */
export function Sheet(p: {
  open: boolean;
  onClose(): void;
  title?: string;
  children: ReactNode;
  scroll?: boolean | KeepInViewScrollProps;
}) {
  const { colors, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const keyboard = useKeyboardHeight(Boolean(p.scroll));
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

  const contentStyle = {
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    paddingBottom: insets.bottom + space.xl,
    gap: space.lg,
  };
  const inner = (
    <>
      {p.title ? (
        <View accessibilityRole="header">
          <SlidingText variant="heading">{p.title}</SlidingText>
        </View>
      ) : null}
      {p.children}
    </>
  );

  return (
    <BottomSheetModal
      ref={ref}
      enableDynamicSizing
      // interactive and adjustPan are the library defaults, written out so nobody switches to
      // 'adjustResize': Android's edge-to-edge window never resizes for the keyboard, and in
      // that mode the library skips its own keyboard offset, leaving the sheet covered. Only
      // 'restore' changes behaviour (the sheet drops back when the keyboard closes). Inputs
      // must be BottomSheetTextInput. The lift is clamped at the top of the screen, so a
      // `scroll` sheet also caps its height to the room above the keyboard.
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustPan"
      maxDynamicContentSize={
        p.scroll ? Math.max(0, window.height - insets.top - keyboard - space.xl * 2) : undefined
      }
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
      {p.scroll ? (
        <BottomSheetScrollView
          {...(typeof p.scroll === 'object' ? p.scroll : null)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={contentStyle}
        >
          {inner}
        </BottomSheetScrollView>
      ) : (
        <BottomSheetView style={contentStyle}>{inner}</BottomSheetView>
      )}
    </BottomSheetModal>
  );
}
