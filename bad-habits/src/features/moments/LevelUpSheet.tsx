import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useScreenFocused } from '@/lib/useScreenFocused';
import { formatAmountUnit } from '@/lib/format';
import { hapticSuccess } from '@/lib/feedback';
import { getAck, noAcknowledgement } from '@/state/acknowledgements';
import { selectHabitState } from '@/state/selectors';
import { useAppStore, useStoreApi, type AppState } from '@/state/store';
import { Staircase } from '@/features/detail/Staircase';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { pendingMoment } from './momentsModel';

const levelUpOf = (s: AppState, id: string) => {
  const bundle = s.bundles[id];
  if (!bundle || bundle.habit.status !== 'active') return null;
  const moment = pendingMoment(selectHabitState(s, id), getAck(s, id));
  return moment?.type === 'levelUp' ? moment : null;
};

/** The first of these habits that has a level-up the person has not seen yet. */
export function usePendingLevelUpId(ids: string[]): string | null {
  return useAppStore((s) => ids.find((id) => levelUpOf(s, id) !== null) ?? null);
}

/** "Level 3: 18 min a day" with the new step filling in. Shows once, then is acknowledged. */
export function LevelUpSheet(p: { habitId: string | null; onAcknowledged?(): void }) {
  const focused = useScreenFocused();
  const { t } = useTranslation();
  const { space } = useTheme();
  const currency = useAppStore((s) => s.settings.currency);
  const habit = useAppStore((s) => (p.habitId ? s.bundles[p.habitId]?.habit : undefined));
  const state = useAppStore((s) =>
    p.habitId && s.bundles[p.habitId]?.habit.status === 'active'
      ? selectHabitState(s, p.habitId)
      : null,
  );
  const ack = useAppStore((s) => (p.habitId ? getAck(s, p.habitId) : noAcknowledgement));
  const pending = state ? pendingMoment(state, ack) : null;
  const moment = pending?.type === 'levelUp' ? pending : null;
  const storeApi = useStoreApi();
  // Keep the last content while the sheet animates out after the acknowledgement.
  const [shown, setShown] = useState({ moment, state });
  if (moment && state && (shown.moment?.level !== moment.level || shown.state !== state)) {
    setShown({ moment, state });
  }
  const open = focused && moment !== null;

  useEffect(() => {
    if (open) hapticSuccess();
  }, [open, p.habitId]);

  const { moment: m, state: s } = shown;
  const close = () => {
    if (!p.habitId || !s) return;
    const store = storeApi.getState();
    store.acknowledge(p.habitId, { ...getAck(store, p.habitId), levelUpsSeen: s.levelUpCount });
    p.onAcknowledged?.();
  };
  if (!m || !s) return null;
  const title = t('moments.levelUpTitle', {
    level: m.level,
    target: formatAmountUnit(m.target, s.measure, currency, habit?.unit, t, habit?.unitOne),
    context: s.period,
  });
  return (
    <Sheet open={open} onClose={close} title={title}>
      <View style={{ gap: space.lg }}>
        <Staircase
          state={s}
          currency={currency}
          unit={habit?.unit}
          unitOne={habit?.unitOne}
          animate
        />
        <Button label={t('moments.keepGoing')} onPress={close} />
      </View>
    </Sheet>
  );
}
