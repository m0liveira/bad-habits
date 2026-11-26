import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';

/**
 * Cancel / title / Save. Save looks and announces as disabled while the draft is
 * invalid, but still takes a press so the form can show what needs attention.
 */
export function FormHeader(p: {
  title: string;
  saveDisabled: boolean;
  onCancel(): void;
  onSave(): void;
}) {
  const { t } = useTranslation();
  const { space } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: space.sm,
      }}
    >
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={t('form.cancel')}
        onPress={p.onCancel}
        style={{ justifyContent: 'center' }}
      >
        <Text color="primary">{t('form.cancel')}</Text>
      </Touchable>
      <Text variant="heading">{p.title}</Text>
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={t('form.save')}
        accessibilityState={{ disabled: p.saveDisabled }}
        onPress={p.onSave}
        style={{
          alignItems: 'flex-end',
          justifyContent: 'center',
          opacity: p.saveDisabled ? 0.5 : 1,
        }}
      >
        <Text color="primary" variant="label">
          {t('form.save')}
        </Text>
      </Touchable>
    </View>
  );
}
