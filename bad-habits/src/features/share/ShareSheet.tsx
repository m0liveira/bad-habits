import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useAppStore } from '@/state/store';
import { palettes } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { fitsQr, shareDraft, shareLink } from './sharePayload';

const QR_SIZE = 240;
// Cameras read dark modules on a light ground, so the code keeps the light palette in both themes.
const QR_INK = palettes.light.ink;
const QR_GROUND = palettes.light.surface;

/** The habit's fresh-start link as a QR code (when it fits) and a Send link button. */
export function ShareSheet(p: { habitId: string; open: boolean; onClose(): void }) {
  const { t } = useTranslation();
  const { radius, space } = useTheme();
  const bundle = useAppStore((s) => s.bundles[p.habitId]);
  const today = useAppStore((s) => s.today);
  const link = useMemo(
    () => (bundle ? shareLink(shareDraft(bundle, today)) : null),
    [bundle, today],
  );
  if (!bundle || !link) return null;

  const send = () => {
    // Closing the system share sheet without picking an app is not an error worth showing.
    Share.share({ message: link }).catch(() => {});
  };

  return (
    <Sheet open={p.open} onClose={p.onClose} title={bundle.habit.name}>
      {fitsQr(link) ? (
        <View style={{ alignItems: 'center', gap: space.md }}>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={t('share.qrLabel', { name: bundle.habit.name })}
            style={{ backgroundColor: QR_GROUND, padding: space.lg, borderRadius: radius.md }}
          >
            <QRCode
              value={link}
              size={QR_SIZE}
              color={QR_INK}
              backgroundColor={QR_GROUND}
              testID="share-qr"
            />
          </View>
          <Text color="inkMuted" style={{ textAlign: 'center' }}>
            {t('share.scan')}
          </Text>
        </View>
      ) : (
        <Text color="inkMuted">{t('share.tooLong')}</Text>
      )}
      <Button label={t('share.sendLink')} onPress={send} />
    </Sheet>
  );
}
