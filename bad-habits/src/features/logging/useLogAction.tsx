import { useCallback, useState, type ReactNode } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { StoreApi } from 'zustand';
import type { LogEntry } from '@/domain/types';
import { periodLogs } from '@/domain/yesNo';
import { quickLogPlan } from '@/features/home/homeModel';
import { selectHabitState } from '@/state/selectors';
import { useAppStore, useStoreApi, type AppState } from '@/state/store';
import { Snackbar } from '@/ui/Snackbar';
import { AmountSheet } from './AmountSheet';

/** Where a list screen shows the amount sheet and notices, so cards don't each mount their own. */
export interface LogHost {
  onNotice(message: string): void;
  openAmount(habitId: string): void;
  /** A second tap undid a yes/no habit; the screen offers to restore the entries. */
  onDeleted(entries: LogEntry[]): void;
}

/**
 * Writes a log on today. For a cut-down habit it returns a gentle note (the slip copy plus the
 * habit's why); otherwise null. A habit made on a later day than today (the clock moved back)
 * writes nothing and returns a kind message; every other error is thrown.
 */
export function recordLog(
  store: StoreApi<AppState>,
  habitId: string,
  value: number,
  t: TFunction,
): string | null {
  const { bundles, logEntry } = store.getState();
  const habit = bundles[habitId]?.habit;
  if (!habit) return null;
  try {
    logEntry(habitId, value);
  } catch (e) {
    // The store refuses amounts (over the cap) with a RangeError too; that is not about the day.
    // logEntry has refreshed `today` by now.
    if (!(e instanceof RangeError) || store.getState().today >= habit.createdOn) throw e;
    return t('day.cannotLog');
  }
  if (habit.kind !== 'cut_down') return null;
  return [t('moments.slip'), habit.why].filter(Boolean).join(' ');
}

let noticeSeq = 0;

/**
 * Logging for one habit: `quickLog` applies the habit's one-tap rule and `openAmount` asks for an
 * amount. With a `host` (a list screen) the sheet and notices live there and `sheet` is null.
 * Without one (e.g. a detail screen) the hook owns the sheet and the caller renders `sheet`; that
 * screen hears about undone entries through `opts.onDeleted` and shows the messages it gets through
 * `opts.onNotice` in its one snackbar. Without `onNotice`, `sheet` brings its own snackbar.
 */
export function useLogAction(
  habitId: string,
  host?: LogHost,
  opts: {
    amountOpenInitially?: boolean;
    onNotice?(message: string): void;
    onDeleted?(entries: LogEntry[]): void;
  } = {},
): { quickLog(): void; logCount(value: number): void; openAmount(): void; sheet: ReactNode } {
  const { t } = useTranslation();
  const store = useStoreApi();
  const currency = useAppStore((s) => s.settings.currency);
  const measure = useAppStore((s) => s.bundles[habitId]?.habit.measure ?? 'count');
  const [amountOpen, setAmountOpen] = useState(opts.amountOpenInitially ?? false);
  const [notice, setNotice] = useState<{ id: number; message: string } | null>(null);

  const onNotice = host ? host.onNotice : opts.onNotice;
  const record = useCallback(
    (value: number) => {
      const message = recordLog(store, habitId, value, t);
      if (message === null) return;
      if (onNotice) onNotice(message);
      else setNotice({ id: ++noticeSeq, message });
    },
    [store, habitId, t, onNotice],
  );

  const openAmount = useCallback(() => {
    if (host) host.openAmount(habitId);
    else setAmountOpen(true);
  }, [host, habitId]);

  const onDeleted = host ? host.onDeleted : opts.onDeleted;
  const quickLog = useCallback(() => {
    // A resumed app may still hold yesterday, whose mark must not be taken for today's.
    store.getState().refreshToday();
    const state = store.getState();
    const bundle = state.bundles[habitId];
    if (!bundle) return;
    const { habit, logs } = bundle;
    const plan = quickLogPlan(habit, selectHabitState(state, habitId));
    if (plan.kind === 'log') record(plan.value);
    else if (plan.kind === 'amount') openAmount();
    else {
      const removed = periodLogs(habit, logs, state.today);
      for (const entry of removed) state.deleteLog(habitId, entry.id);
      onDeleted?.(removed);
    }
  }, [store, habitId, record, openAmount, onDeleted]);

  /** A held count: one log for the total, on the day it ends (a deleted habit logs nothing). */
  const logCount = useCallback(
    (value: number) => {
      store.getState().refreshToday();
      if (!store.getState().bundles[habitId]) return;
      record(value);
    },
    [store, habitId, record],
  );

  const sheet = host ? null : (
    <>
      <AmountSheet
        open={amountOpen}
        measure={measure}
        currency={currency}
        onSubmit={(value) => {
          setAmountOpen(false);
          record(value);
        }}
        onClose={() => setAmountOpen(false)}
      />
      {onNotice ? null : (
        <Snackbar
          key={notice?.id}
          message={notice?.message ?? ''}
          visible={notice !== null}
          onHide={() => setNotice(null)}
        />
      )}
    </>
  );

  return { quickLog, logCount, openAmount, sheet };
}
