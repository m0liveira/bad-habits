import { Modal, Pressable, View } from 'react-native';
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
  return (
    <Modal
      testID="confirm-modal"
      visible={p.open}
      transparent
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={p.onCancel}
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
          <Text variant="heading" accessibilityRole="header" accessible>
            {p.title}
          </Text>
          <Text color="inkMuted">{p.body}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm }}>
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
