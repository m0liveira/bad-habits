import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { compareISO } from '@/domain/engine';
import type { ISODate, LogEntry } from '@/domain/types';
import { periodLogs } from '@/domain/yesNo';
import { readLogAmount } from '@/features/logging/readAmount';
import { amountLabel, formatISODate } from '@/lib/format';
import { useAppStore, useStoreApi } from '@/state/store';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useKeepInView } from '@/ui/useKeepInView';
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
  const keep = useKeepInView();
  const { reset } = keep;
  const [text, setText] = useState('');
  const [error, setError] = useState<string | undefined>();
  const entries = useMemo(() => (logs ?? []).filter((l) => l.date === p.date), [logs, p.date]);
  const { date } = p;
  // Keep the title while the sheet animates closed.
  const [shownDate, setShownDate] = useState(date);
  if (date && date !== shownDate) setShownDate(date);
  // A closed sheet keeps no focus or scroll position for the next day it opens.
  useEffect(() => {
    if (date === null) reset();
  }, [date, reset]);
  if (!habit) return null;
  const measure = habit.measure;
  // A yes/no habit is done once per period: the sheet of any day in it shows and undoes that.
  const done = measure === 'check' && date ? periodLogs(habit, logs ?? [], date) : entries;
  const doneElsewhere =
    measure === 'check' && date && done.length > 0 && !done.some((l) => l.date === date)
      ? done.reduce((a, b) => (compareISO(b.date, a.date) > 0 ? b : a)).date
      : null;

  const close = () => {
    setText('');
    setError(undefined);
    p.onClose();
  };
  const remove = (list: LogEntry[]) => {
    const removed = list.map((l) => store.getState().deleteLog(p.habitId, l.id));
    p.onDeleted(removed);
  };
  // Closing puts the host's Undo in view, and keeps a double tap from marking the open day. The
  // second tap can still hold this render's `done`, whose logs are gone by then.
  const undoDone = () => {
    const logged = store.getState().bundles[p.habitId]?.logs ?? [];
    const left = done.filter((l) => logged.some((x) => x.id === l.id));
    if (left.length === 0) return;
    remove(left);
    close();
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
  // The second tap of a double tap can still hold the render from before the first one's mark.
  const markDone = () => {
    const live = store.getState().bundles[p.habitId];
    if (date && live && periodLogs(live.habit, live.logs, date).length > 0) return;
    add(1);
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
      scroll={keep.scrollProps}
    >
      {done.length === 0 ? <Text color="inkMuted">{t('day.empty')}</Text> : null}
      {doneElsewhere ? (
        <Text color="inkMuted">
          {t('day.doneOn', {
            date: formatISODate(
              doneElsewhere,
              habit.period === 'week' ? { weekday: 'long' } : { month: 'long', day: 'numeric' },
            ),
          })}
        </Text>
      ) : null}
      {measure === 'check'
        ? null
        : entries.map((entry) => (
            <View key={entry.id} onLayout={keep.rowLayout(entry.id)}>
              <DayEntryRow
                entry={entry}
                measure={measure}
                currency={currency}
                unit={habit.unit}
                unitOne={habit.unitOne}
                label={label}
                input={BottomSheetTextInput}
                onEdit={(value) => store.getState().editLog(p.habitId, entry.id, value)}
                onDelete={() => remove([entry])}
                onFocusChange={(on) => (on ? keep.focusRow(entry.id) : keep.blur(entry.id))}
              />
            </View>
          ))}
      {measure === 'check' ? (
        <Button
          label={done.length > 0 ? t('day.undoDone') : t('day.markDone')}
          tone={done.length > 0 ? 'secondary' : 'primary'}
          onPress={done.length > 0 ? undoDone : markDone}
        />
      ) : (
        <>
          <TextField
            input={BottomSheetTextInput}
            label={label}
            onFocus={() => keep.focusEnd()}
            onBlur={() => keep.blur('end')}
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
