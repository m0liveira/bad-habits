import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Card } from '@/ui/Card';
import { SectionHeader } from '@/ui/SectionHeader';
import { Text } from '@/ui/Text';
import type { TotalModel } from './totalModel';

/** "Total", then the big figure ("1,500 min", "8 fewer cigarettes") with what it is measured from. */
export function TotalCard(p: { model: TotalModel }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  return (
    <View>
      <SectionHeader title={t('detail.total')} />
      <Card>
        <View style={{ gap: space.xs }}>
          <Text variant="heading" numeric>
            {p.model.value}
          </Text>
          <Text variant="caption" color="inkMuted">
            {p.model.caption}
          </Text>
        </View>
      </Card>
    </View>
  );
}
