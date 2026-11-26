import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { Trash2 } from 'lucide-react-native';
import type { LogEntry, Measure } from '@/domain/types';
import { formatAmount, parseAmountInput } from '@/lib/format';
import type { AppSettings } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { TextField } from '@/ui/TextField';
import { Touchable } from '@/ui/Touchable';

const pad = (n: number) => String(n).padStart(2, '0');

/** The editable text for a stored value: cents become units, whole amounts drop the decimals. */
export function editText(value: number, measure: Measure): string {
  if (measure !== 'money') return String(value);
  return value % 100 === 0 ? String(value / 100) : (value / 100).toFixed(2);
}

/** One logged entry: its time and value, an inline edit field and a delete button. */
export function DayEntryRow(p: {
  entry: LogEntry;
  measure: Measure;
  currency: AppSettings['currency'];
  onEdit(value: number): void;
  onDelete(): void;
}) {
  const { t } = useTranslation();
  const { colors, size, space } = useTheme();
  const [text, setText] = useState(editText(p.entry.value, p.measure));
  const [error, setError] = useState<string | undefined>();
  const created = new Date(p.entry.createdAt);
  const shown = formatAmount(p.entry.value, p.measure, p.currency);
  const time = `${pad(created.getHours())}:${pad(created.getMinutes())}`;

  const commit = () => {
    const value = parseAmountInput(text, p.measure);
    if (value === null) {
      setError(t('errors.amountInvalid'));
      return;
    }
    setError(undefined);
    setText(editText(value, p.measure));
    if (value !== p.entry.value) p.onEdit(value);
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
      <View style={{ flex: 1 }}>
        <TextField
          input={BottomSheetTextInput}
          label={`${time} · ${shown}`}
          accessibilityLabel={t('day.editEntry', { value: shown })}
          value={text}
          onChangeText={(next) => {
            setText(next);
            setError(undefined);
          }}
          onBlur={commit}
          onSubmitEditing={commit}
          error={error}
          keyboardType={p.measure === 'money' ? 'decimal-pad' : 'number-pad'}
          returnKeyType="done"
        />
      </View>
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={t('day.deleteEntry', { value: shown })}
        onPress={p.onDelete}
        style={{ alignItems: 'center', justifyContent: 'center', marginTop: size.touchMin / 2 }}
      >
        <Trash2 size={size.icon} strokeWidth={1.75} color={colors.inkMuted} />
      </Touchable>
    </View>
  );
}
