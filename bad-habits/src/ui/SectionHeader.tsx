import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

export function SectionHeader(p: { title: string; trailing?: string }) {
  const { space } = useTheme();
  return (
    <View
      accessibilityRole="header"
      style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: space.sm }}
    >
      <Text variant="overline" color="inkMuted">
        {p.title}
      </Text>
      {p.trailing ? (
        <Text variant="overline" color="inkMuted">
          {p.trailing}
        </Text>
      ) : null}
    </View>
  );
}
