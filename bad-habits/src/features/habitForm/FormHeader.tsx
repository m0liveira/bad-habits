import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { SlidingText } from '@/ui/SlidingText';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';

/**
 * Cancel (muted) / title / Save (green, heading-sized: the main action). Save is always enabled:
 * pressing it with an invalid draft shows what needs attention instead of saving.
 */
export function FormHeader(p: { title: string; onCancel(): void; onSave(): void }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space.md,
        paddingTop: space.sm,
      }}
    >
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={t('form.cancel')}
        onPress={p.onCancel}
        style={{ justifyContent: 'center' }}
      >
        <Text color="inkMuted">{t('form.cancel')}</Text>
      </Touchable>
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <SlidingText variant="heading">{p.title}</SlidingText>
      </View>
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={t('form.save')}
        onPress={p.onSave}
        style={{ alignItems: 'flex-end', justifyContent: 'center' }}
      >
        <Text color="primary" variant="heading">
          {t('form.save')}
        </Text>
      </Touchable>
    </View>
  );
}
