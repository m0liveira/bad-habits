import { useRef, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Modal,
  Platform,
  Pressable,
  Text as RNText,
  View,
} from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from './Button';
import { useMotion } from './motion';
import { Text } from './Text';

/** Centred confirmation. Scrim tap and Android Back both cancel; `destructive` turns confirm red. */
export function ConfirmDialog(p: {
  open: boolean;
  title: string;
  body: string;
  cancelLabel: string;
  confirmLabel: string;
  destructive?: boolean;
  onCancel(): void;
  onConfirm(): void;
}) {
  const { colors, radius, space } = useTheme();
  const { reduced } = useMotion();
  const title = useRef<ComponentRef<typeof RNText>>(null);
  // TalkBack otherwise stays on the screen behind; start it on the title once the dialog shows.
  const focusTitle = () => {
    if (Platform.OS !== 'android') return;
    const node = findNodeHandle(title.current);
    if (typeof node === 'number') AccessibilityInfo.setAccessibilityFocus(node);
  };
  return (
    <Modal
      testID="confirm-modal"
      visible={p.open}
      transparent
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={p.onCancel}
      onShow={focusTitle}
      statusBarTranslucent
    >
      <View
        accessibilityViewIsModal
        style={{ flex: 1, justifyContent: 'center', padding: space.xl }}
      >
        <Pressable
          testID="confirm-scrim"
          importantForAccessibility="no"
          onPress={p.onCancel}
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: colors.scrim,
          }}
        />
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: radius.lg,
            padding: space.xl,
            gap: space.md,
          }}
        >
          <Text ref={title} variant="heading" accessibilityRole="header" accessible>
            {p.title}
          </Text>
          <Text color="inkMuted">{p.body}</Text>
          <View
            testID="confirm-actions"
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
              gap: space.sm,
            }}
          >
            <Button label={p.cancelLabel} tone="secondary" onPress={p.onCancel} />
            <Button
              label={p.confirmLabel}
              tone={p.destructive ? 'danger' : 'primary'}
              onPress={p.onConfirm}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
