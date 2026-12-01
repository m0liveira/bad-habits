import { useTranslation } from 'react-i18next';
import { Share2 } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Card } from '@/ui/Card';
import { Text } from '@/ui/Text';

/** Share is a card of its own at the end of Detail: one tap opens the QR and link sheet. */
export function ShareCard(p: { onPress(): void }) {
  const { t } = useTranslation();
  const { colors, size, space } = useTheme();
  return (
    <Card onPress={p.onPress} accessibilityLabel={t('share.card')}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Share2 size={size.icon} strokeWidth={1.75} color={colors.primary} />
        <Text color="primary" variant="label">
          {t('share.card')}
        </Text>
      </View>
    </Card>
  );
}
