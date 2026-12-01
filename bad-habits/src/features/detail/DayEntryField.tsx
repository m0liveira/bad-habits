import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type TextInputProps } from 'react-native';
import { Trash2 } from 'lucide-react-native';
import type { LogEntry, Measure } from '@/domain/types';
import { formatAmountUnit } from '@/lib/format';
import type { AppSettings } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { Touchable } from '@/ui/Touchable';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * One entry of the day sheet: its time and value, a field and a bin. Controlled: the sheet owns
 * the typing and saves it all with Update, so nothing here writes, not even on blur. `position`
 * (1-based, with `total`) tells entries apart for a screen reader when the day has several.
 */
export function DayEntryField(p: {
  entry: LogEntry;
  measure: Measure;
  currency: AppSettings['currency'];
  unit?: string | null;
  unitOne?: string | null;
  label: string;
  text: string;
  error?: string;
  input?: ComponentType<TextInputProps>;
  position?: number;
  total?: number;
  onChangeText(text: string): void;
  onDelete(): void;
  onFocusChange?(focused: boolean): void;
  onSubmit?(): void;
}) {
  const { t } = useTranslation();
  const { colors, size, space } = useTheme();
  const created = new Date(p.entry.createdAt);
  const shown = formatAmountUnit(p.entry.value, p.measure, p.currency, p.unit, t, p.unitOne);
  const time = `${pad(created.getHours())}:${pad(created.getMinutes())}`;
  const several = p.total !== undefined && p.total > 1 && p.position !== undefined;
  const n = { n: p.position ?? 1, total: p.total ?? 1 };
  const deleteLabel = several
    ? t('day.deleteEntryOf', { value: shown, ...n })
    : t('day.deleteEntry', { value: shown });
  const editLabel = several
    ? t('day.editEntryOf', { value: shown, ...n })
    : t('day.editEntry', { value: shown });

  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="label" numeric>
          {`${time} · ${shown}`}
        </Text>
        <Touchable
          accessibilityRole="button"
          accessibilityLabel={deleteLabel}
          onPress={p.onDelete}
          style={{ alignItems: 'center', justifyContent: 'center' }}
        >
          <Trash2 size={size.icon} strokeWidth={1.75} color={colors.inkMuted} />
        </Touchable>
      </View>
      <TextField
        input={p.input}
        label={p.label}
        accessibilityLabel={editLabel}
        value={p.text}
        onChangeText={p.onChangeText}
        onFocus={() => p.onFocusChange?.(true)}
        onBlur={() => p.onFocusChange?.(false)}
        onSubmitEditing={p.onSubmit}
        error={p.error}
        keyboardType={p.measure === 'money' ? 'decimal-pad' : 'number-pad'}
        returnKeyType="done"
      />
    </View>
  );
}
