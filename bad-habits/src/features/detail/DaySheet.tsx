import { useMemo, useRef, useState } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import type { ISODate, LogEntry } from '@/domain/types';
import { readLogAmount } from '@/features/logging/readAmount';
import { amountLabel, formatISODate } from '@/lib/format';
import { useAppStore, useStoreApi } from '@/state/store';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { DayEntryRow } from './DayEntryRow';

/**
 * One calendar day: its entries (edit or delete) and a way to add one for a past day. Deletes
 * are reported through `onDeleted` so the host can offer Undo after the sheet has closed.
 */
export function DaySheet(p: {
  habitId: string;
  date: ISODate | null;
  onClose(): void;
  onDeleted(entries: LogEntry[]): void;
}) {
  const { t } = useTranslation();
  const store = useStoreApi();
  const habit = useAppStore((s) => s.bundles[p.habitId]?.habit);
  const logs = useAppStore((s) => s.bundles[p.habitId]?.logs);
  const currency = useAppStore((s) => s.settings.currency);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | undefined>();
  const entries = useMemo(() => (logs ?? []).filter((l) => l.date === p.date), [logs, p.date]);
  const { date } = p;
  // Keep the title while the sheet animates closed.
  const [shownDate, setShownDate] = useState(date);
  if (date && date !== shownDate) setShownDate(date);
  if (!habit) return null;
  const measure = habit.measure;

  const close = () => {
    setText('');
    setError(undefined);
    p.onClose();
  };
  const remove = (list: LogEntry[]) => {
    const removed = list.map((l) => store.getState().deleteLog(p.habitId, l.id));
    p.onDeleted(removed);
  };
  const add = (value: number) => {
    if (!date) return;
    try {
      store.getState().logEntry(p.habitId, value, date);
      setText('');
      setError(undefined);
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      setError(t('day.cannotLog'));
    }
  };
  const submit = () => {
    const { value, error: message } = readLogAmount(text, measure, t);
    if (value === undefined) setError(message);
    else add(value);
  };
  const label = amountLabel(measure, currency, t);

  return (
    <Sheet
      open={date !== null}
      title={
        shownDate
          ? formatISODate(shownDate, { weekday: 'long', month: 'long', day: 'numeric' })
          : ''
      }
      onClose={close}
      scroll
      scroller={scrollRef}
    >
      {entries.length === 0 ? <Text color="inkMuted">{t('day.empty')}</Text> : null}
      {measure === 'check'
        ? null
        : entries.map((entry) => (
            <DayEntryRow
              key={entry.id}
              entry={entry}
              measure={measure}
              currency={currency}
              unit={habit.unit}
              label={label}
              input={BottomSheetTextInput}
              onEdit={(value) => store.getState().editLog(p.habitId, entry.id, value)}
              onDelete={() => remove([entry])}
            />
          ))}
      {measure === 'check' ? (
        <Button
          label={entries.length > 0 ? t('day.undoDone') : t('day.markDone')}
          tone={entries.length > 0 ? 'secondary' : 'primary'}
          onPress={() => (entries.length > 0 ? remove(entries) : add(1))}
        />
      ) : (
        <>
          <TextField
            input={BottomSheetTextInput}
            label={label}
            // The add field and its button are last: once the keyboard has resized the sheet,
            // scroll them into view together.
            onFocus={() =>
              setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 300)
            }
            value={text}
            onChangeText={(next) => {
              setText(next);
              setError(undefined);
            }}
            error={error}
            keyboardType={measure === 'money' ? 'decimal-pad' : 'number-pad'}
            returnKeyType="done"
            onSubmitEditing={submit}
          />
          <Button label={t('day.addEntry')} onPress={submit} />
        </>
      )}
      {measure === 'check' && error ? (
        <Text variant="caption" color="error">
          {error}
        </Text>
      ) : null}
    </Sheet>
  );
}
