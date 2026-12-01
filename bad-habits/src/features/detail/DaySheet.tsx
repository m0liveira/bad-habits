import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { compareISO } from '@/domain/engine';
import type { ISODate, LogEntry } from '@/domain/types';
import { periodLogs } from '@/domain/yesNo';
import { readLogAmount } from '@/features/logging/readAmount';
import { amountLabel, amountToEditText, formatISODate } from '@/lib/format';
import { useAppStore, useStoreApi } from '@/state/store';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useKeepInView } from '@/ui/useKeepInView';
import { DayEntryField } from './DayEntryField';

/** What the person has typed in this sheet; it belongs to one habit and day and is never saved by itself. */
type Draft = {
  key: string;
  /** Typed text by entry id; an entry without one shows its stored value. */
  texts: Record<string, string>;
  errors: Record<string, string>;
  /** The add field of a day without entries. */
  add: string;
  addError?: string;
  saveError?: string;
};

const blank = (key: string): Draft => ({ key, texts: {}, errors: {}, add: '' });

/** A direct child of the scroll content: reports its place to `useKeepInView` and forgets it on unmount. */
function Slot(p: { id: string; keep: ReturnType<typeof useKeepInView>; children: ReactNode }) {
  const { id } = p;
  const { forgetRow } = p.keep;
  useEffect(() => () => forgetRow(id), [forgetRow, id]);
  return <View onLayout={p.keep.rowLayout(id)}>{p.children}</View>;
}

/**
 * One calendar day. A day with entries shows each in a field and saves every change together
 * with Update (nothing is written before all of them are valid); a day without entries has an
 * add field. Deletes act at once and are reported through `onDeleted` so the host can offer Undo
 * after the sheet has closed.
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
  const { date } = p;
  // The sheet's content stays mounted while it animates closed: it keeps showing the day it was
  // opened for (`date` is null by then), and only `date` lets a press write.
  const [shownDate, setShownDate] = useState(date);
  if (date && date !== shownDate) setShownDate(date);
  const key = shownDate ? `${p.habitId}|${shownDate}` : '';
  const [stored, setDraft] = useState<Draft>(() => blank(key));
  // Typing never outlives its habit and day: another key reads as an empty draft.
  const draft = stored.key === key && date !== null ? stored : blank(key);
  const patch = (next: Partial<Draft>) =>
    setDraft((prev) => ({ ...(prev.key === key ? prev : blank(key)), ...next }));
  // True from the first Update press until the sheet closes; a validation error or a failed save lets go.
  const saving = useRef(false);
  const entries = useMemo(
    () => (logs ?? []).filter((l) => l.date === shownDate),
    [logs, shownDate],
  );
  // A closed sheet keeps no typing, focus, scroll position or press for the next day it opens.
  useEffect(() => {
    saving.current = false;
    if (date === null) reset();
  }, [p.habitId, date, reset]);
  // Closed: forget the typing (it belongs to no key now), so the next opening starts from storage.
  if (date === null && stored.key !== '') setDraft(blank(''));
  if (!habit) return null;
  const measure = habit.measure;
  // A yes/no habit is done once per period: the sheet of any day in it shows and undoes that.
  const done =
    measure === 'check' && shownDate ? periodLogs(habit, logs ?? [], shownDate) : entries;
  const doneElsewhere =
    measure === 'check' && shownDate && done.length > 0 && !done.some((l) => l.date === shownDate)
      ? done.reduce((a, b) => (compareISO(b.date, a.date) > 0 ? b : a)).date
      : null;

  const close = () => {
    setDraft(blank(key));
    p.onClose();
  };
  const remove = (list: LogEntry[]) => {
    const removed = list.map((l) => store.getState().deleteLog(p.habitId, l.id));
    p.onDeleted(removed);
  };
  const removeEntry = (entry: LogEntry) => {
    if (!date) return;
    const { [entry.id]: _text, ...texts } = draft.texts;
    const { [entry.id]: _error, ...errors } = draft.errors;
    remove([entry]);
    patch({ texts, errors });
  };
  // Closing puts the host's Undo in view, and keeps a double tap from marking the open day. The
  // second tap can still hold this render's `done`, whose logs are gone by then.
  const undoDone = () => {
    if (!date) return;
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
      patch({ add: '', addError: undefined });
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      patch({ addError: t('day.cannotLog') });
    }
  };
  // The second tap of a double tap can still hold the render from before the first one's mark.
  const markDone = () => {
    const live = store.getState().bundles[p.habitId];
    if (date && live && periodLogs(live.habit, live.logs, date).length > 0) return;
    add(1);
  };
  const submitAdd = () => {
    const { value, error: message } = readLogAmount(draft.add, measure, t);
    if (value === undefined) patch({ addError: message });
    else add(value);
  };
  // Every typed field is read first: one that fails keeps all of them unsaved. Saving then writes
  // the changed ones in one go, or says kindly that it could not and keeps the typing.
  const update = () => {
    if (saving.current || !date) return;
    saving.current = true;
    const live = store.getState().bundles[p.habitId]?.logs ?? [];
    const errors: Record<string, string> = {};
    const edits: { logId: string; value: number }[] = [];
    for (const entry of live.filter((l) => l.date === date)) {
      const typed = draft.texts[entry.id];
      if (typed === undefined) continue;
      const { value, error: message } = readLogAmount(typed, measure, t);
      if (value === undefined) errors[entry.id] = message;
      else if (value !== entry.value) edits.push({ logId: entry.id, value });
    }
    if (Object.keys(errors).length > 0) {
      saving.current = false;
      patch({ errors, saveError: undefined });
      return;
    }
    if (edits.length > 0) {
      try {
        store.getState().editLogs(p.habitId, edits);
      } catch {
        saving.current = false;
        patch({ errors: {}, saveError: t('day.cannotSave') });
        return;
      }
    }
    close();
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
        : entries.map((entry, i) => (
            <Slot key={entry.id} id={entry.id} keep={keep}>
              <DayEntryField
                entry={entry}
                measure={measure}
                currency={currency}
                unit={habit.unit}
                unitOne={habit.unitOne}
                label={label}
                text={draft.texts[entry.id] ?? amountToEditText(entry.value, measure)}
                error={draft.errors[entry.id]}
                position={i + 1}
                total={entries.length}
                input={BottomSheetTextInput}
                onChangeText={(next) => {
                  const { [entry.id]: _text, ...others } = draft.texts;
                  const { [entry.id]: _error, ...errors } = draft.errors;
                  // Typed back to what it was: untouched, so Update never writes the old value
                  // over a change made elsewhere meanwhile.
                  const same = next === amountToEditText(entry.value, measure);
                  patch({
                    texts: same ? others : { ...others, [entry.id]: next },
                    errors,
                    saveError: undefined,
                  });
                }}
                onDelete={() => removeEntry(entry)}
                onFocusChange={(on) => (on ? keep.focusRow(entry.id) : keep.blur(entry.id))}
              />
            </Slot>
          ))}
      {measure === 'check' ? (
        <Button
          label={done.length > 0 ? t('day.undoDone') : t('day.markDone')}
          tone={done.length > 0 ? 'secondary' : 'primary'}
          onPress={done.length > 0 ? undoDone : markDone}
        />
      ) : entries.length === 0 ? (
        <>
          <TextField
            input={BottomSheetTextInput}
            label={label}
            onFocus={() => keep.focusEnd()}
            onBlur={() => keep.blur('end')}
            value={draft.add}
            onChangeText={(next) => patch({ add: next, addError: undefined })}
            error={draft.addError}
            keyboardType={measure === 'money' ? 'decimal-pad' : 'number-pad'}
            returnKeyType="done"
            onSubmitEditing={submitAdd}
          />
          <Button label={t('day.addEntry')} onPress={submitAdd} />
        </>
      ) : (
        <>
          {draft.saveError ? (
            <Text variant="caption" color="error" accessibilityLiveRegion="polite">
              {draft.saveError}
            </Text>
          ) : null}
          <Button label={t('day.update')} onPress={update} />
        </>
      )}
      {measure === 'check' && draft.addError ? (
        <Text variant="caption" color="error" accessibilityLiveRegion="polite">
          {draft.addError}
        </Text>
      ) : null}
    </Sheet>
  );
}
