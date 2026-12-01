import { Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

/**
 * A value that can't be changed here: a lock, the value and an explanation, instead of a control
 * that looks disabled. `note` replaces the usual explanation. TalkBack reads it as one item.
 */
export function ReadOnlyValue(p: { label: string; value: string; note?: string }) {
  const { t } = useTranslation();
  const { colors, radius, size, space } = useTheme();
  const note = p.note ?? t('form.readOnly');
  return (
    <View
      accessible
      accessibilityLabel={`${p.label}: ${p.value}. ${note}`}
      style={{
        backgroundColor: colors.surfaceSunken,
        borderRadius: radius.sm,
        minHeight: size.touchMin,
        paddingHorizontal: space.lg,
        paddingVertical: space.sm,
        justifyContent: 'center',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Lock size={size.icon * 0.75} strokeWidth={1.75} color={colors.inkMuted} />
        <Text style={{ flexShrink: 1 }}>{p.value}</Text>
      </View>
      <Text variant="caption" color="inkMuted">
        {note}
      </Text>
    </View>
  );
}
