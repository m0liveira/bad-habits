import { useState, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type TextInputProps } from 'react-native';
import { Trash2 } from 'lucide-react-native';
import type { LogEntry, Measure } from '@/domain/types';
import { readLogAmount } from '@/features/logging/readAmount';
import { amountToEditText, formatAmountUnit } from '@/lib/format';
import type { AppSettings } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { Touchable } from '@/ui/Touchable';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * One logged entry: its time (after `day` when given) and value, an inline edit field and a
 * delete button. A Yes/No entry is always 1, so it has no edit field, only delete. `input`
 * swaps the text input, e.g. a sheet-aware one inside a bottom sheet.
 */
export function DayEntryRow(p: {
  entry: LogEntry;
  measure: Measure;
  currency: AppSettings['currency'];
  /** What a count habit counts, named in the entry and its TalkBack labels. */
  unit?: string | null;
  unitOne?: string | null;
  label: string;
  day?: string;
  input?: ComponentType<TextInputProps>;
  onEdit(value: number): void;
  onDelete(): void;
  /** The edit field gained or lost focus (a scrolling host keeps it in view). */
  onFocusChange?(focused: boolean): void;
}) {
  const { t } = useTranslation();
  const { colors, size, space } = useTheme();
  const [text, setText] = useState(amountToEditText(p.entry.value, p.measure));
  const [error, setError] = useState<string | undefined>();
  const [focused, setFocused] = useState(false);
  // The same entry can be edited elsewhere (the day sheet over Detail); follow the stored
  // value while this field is idle, so a later blur never writes the old number back.
  const [shownValue, setShownValue] = useState(p.entry.value);
  if (!focused && shownValue !== p.entry.value) {
    setShownValue(p.entry.value);
    setText(amountToEditText(p.entry.value, p.measure));
    setError(undefined);
  }
  const created = new Date(p.entry.createdAt);
  const check = p.measure === 'check';
  const shown = check
    ? t('day.doneEntry')
    : formatAmountUnit(p.entry.value, p.measure, p.currency, p.unit, t, p.unitOne);
  const time = `${pad(created.getHours())}:${pad(created.getMinutes())}`;

  const commit = () => {
    const { value, error: message } = readLogAmount(text, p.measure, t);
    if (value === undefined) {
      setError(message);
      return;
    }
    setError(undefined);
    setText(amountToEditText(value, p.measure));
    if (value !== p.entry.value) p.onEdit(value);
  };

  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="label" numeric>
          {`${p.day ? `${p.day} ` : ''}${time} · ${shown}`}
        </Text>
        <Touchable
          accessibilityRole="button"
          accessibilityLabel={t('day.deleteEntry', { value: shown })}
          onPress={p.onDelete}
          style={{ alignItems: 'center', justifyContent: 'center' }}
        >
          <Trash2 size={size.icon} strokeWidth={1.75} color={colors.inkMuted} />
        </Touchable>
      </View>
      {check ? null : (
        <TextField
          input={p.input}
          label={p.label}
          accessibilityLabel={t('day.editEntry', { value: shown })}
          value={text}
          onChangeText={(next) => {
            setText(next);
            setError(undefined);
          }}
          onFocus={() => {
            setFocused(true);
            p.onFocusChange?.(true);
          }}
          onBlur={() => {
            setFocused(false);
            p.onFocusChange?.(false);
            commit();
          }}
          onSubmitEditing={commit}
          error={error}
          keyboardType={p.measure === 'money' ? 'decimal-pad' : 'number-pad'}
          returnKeyType="done"
        />
      )}
    </View>
  );
}
