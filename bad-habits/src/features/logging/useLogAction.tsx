import { useCallback, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { quickLogPlan } from '@/features/home/homeModel';
import { selectHabitState } from '@/state/selectors';
import { useAppStore, useStoreApi } from '@/state/store';
import { Snackbar } from '@/ui/Snackbar';
import { AmountSheet } from './AmountSheet';

/**
 * Logging for one habit: `quickLog` applies the habit's one-tap rule, `openAmount` asks for an
 * amount. `sheet` must be rendered by the caller. A cut-down log shows a gentle note with the
 * habit's why; pass `onNotice` to show it elsewhere (e.g. one snackbar for a whole list).
 */
export function useLogAction(
  habitId: string,
  opts: { onNotice?(message: string): void } = {},
): { quickLog(): void; openAmount(): void; sheet: ReactNode } {
  const { t } = useTranslation();
  const store = useStoreApi();
  const currency = useAppStore((s) => s.settings.currency);
  const measure = useAppStore((s) => s.bundles[habitId]?.habit.measure ?? 'count');
  const [amountOpen, setAmountOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { onNotice } = opts;

  const record = useCallback(
    (value: number) => {
      const { bundles, logEntry } = store.getState();
      const habit = bundles[habitId]?.habit;
      if (!habit) return;
      logEntry(habitId, value);
      if (habit.kind !== 'cut_down') return;
      const message = [t('moments.slip'), habit.why].filter(Boolean).join(' ');
      if (onNotice) onNotice(message);
      else setNotice(message);
    },
    [store, habitId, t, onNotice],
  );

  const quickLog = useCallback(() => {
    const state = store.getState();
    const habit = state.bundles[habitId]?.habit;
    if (!habit) return;
    const plan = quickLogPlan(habit, selectHabitState(state, habitId));
    if (plan.kind === 'log') record(plan.value);
    else if (plan.kind === 'amount') setAmountOpen(true);
  }, [store, habitId, record]);

  const openAmount = useCallback(() => setAmountOpen(true), []);

  const sheet = (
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
      <Snackbar message={notice ?? ''} visible={notice !== null} onHide={() => setNotice(null)} />
    </>
  );

  return { quickLog, openAmount, sheet };
}
