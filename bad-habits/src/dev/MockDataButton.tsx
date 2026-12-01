import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { dataKind, type DataKind } from '@/backup/mockIds';
import { failureKey } from '@/features/settings/BackupSection';
import { useAppStore, useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Text } from '@/ui/Text';
import { mockBackup } from './mockData';

const SAVED_FIRST =
  'Your data is saved first. It replaces any earlier copy. Bring it back with Settings, Restore previous data. Anything you log meanwhile is lost then.';

/** As in `applyBackup`: an empty phone and mockup data save no copy, so nothing may promise one. */
const BODY: Record<DataKind, string> = {
  real: SAVED_FIRST,
  mixed: SAVED_FIRST,
  mock: 'This phone holds mockup data, so no copy is saved. An earlier copy of your data stays as it is.',
  empty: 'There are no habits on this phone, so no copy is saved.',
};

/**
 * Dev only (in the gallery): replaces the phone's data with believable mockup data, through the
 * safety copy and after asking. The phone's settings stay as they are.
 */
export function MockDataButton() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const store = useStoreApi();
  const kind = useAppStore((s) => dataKind(Object.keys(s.bundles)));
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // Set at once, where `busy` waits for a render: a second press in between must not run.
  const running = useRef(false);

  const load = async () => {
    setAsking(false);
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      // A resumed app may still hold yesterday; the data is dated back from the real today.
      store.getState().refreshToday();
      const { today, settings, applyBackup } = store.getState();
      const own = Object.entries(settings).map(([key, value]) => [`settings.${key}`, value]);
      const { savedPrevious } = await applyBackup(mockBackup(today, Object.fromEntries(own)));
      setMessage(
        savedPrevious
          ? 'Mockup data loaded. Your data is saved: Settings, Restore previous data.'
          : 'Mockup data loaded. There was nothing of yours to save.',
      );
    } catch (e) {
      setMessage(t(failureKey(e)));
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: space.sm }}>
      <Button
        label={busy ? 'Loading mockup data…' : 'Load mockup data (replaces your data)'}
        tone="secondary"
        disabled={busy}
        onPress={() => {
          setMessage('');
          setAsking(true);
        }}
      />
      <View accessibilityLiveRegion="polite">
        {message ? <Text variant="caption">{message}</Text> : null}
      </View>
      <ConfirmDialog
        open={asking}
        title="Replace your data with mockup data?"
        body={BODY[kind]}
        cancelLabel="Cancel"
        confirmLabel="Load"
        destructive
        onCancel={() => setAsking(false)}
        onConfirm={() => void load()}
      />
    </View>
  );
}
