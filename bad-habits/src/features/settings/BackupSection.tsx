import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { pickBackup } from '@/backup/backupService';
import type { BackupFile } from '@/backup/backupFile';
import { todayISO } from '@/lib/clock';
import { formatISODate } from '@/lib/format';
import { useAppStore } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Text } from '@/ui/Text';

interface Pending {
  file: BackupFile;
  habits: number;
  entries: number;
  exportedAt: string;
}
interface Previous {
  exportedAt: string;
  file: BackupFile;
}

const dateOf = (iso: string) =>
  formatISODate(todayISO(new Date(iso)), { month: 'short', day: 'numeric' });

/** Export, import and restore-previous-data, with a typed confirmation before anything is replaced. */
export function BackupSection() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const exportBackup = useAppStore((s) => s.exportBackup);
  const applyBackup = useAppStore((s) => s.applyBackup);
  const previousData = useAppStore((s) => s.previousData);
  // The safety copy is only written when the phone has habits; the copy must not promise one otherwise.
  const hasHabits = useAppStore((s) => Object.keys(s.bundles).length > 0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [previous, setPrevious] = useState<Previous | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let alive = true;
    void previousData().then((p) => {
      if (alive) setPrevious(p);
    });
    return () => {
      alive = false;
    };
  }, [previousData]);

  /** Runs one export or import at a time; the buttons are off until it ends. */
  const guarded = async (action: () => Promise<void>) => {
    setMessage('');
    setBusy(true);
    try {
      await action();
    } catch {
      setMessage(t('backup.failed'));
    } finally {
      setBusy(false);
    }
  };

  const onImport = () =>
    guarded(async () => {
      const result = await pickBackup();
      if ('status' in result) return;
      if (!result.ok) {
        setMessage(t(`backup.${result.reason}`));
        return;
      }
      setPending({ file: result.file, ...result.summary });
    });

  const onRestorePrevious = () => {
    if (!previous) return;
    const { habits, logs } = previous.file.data;
    setPending({
      file: previous.file,
      habits: habits.length,
      entries: logs.length,
      exportedAt: previous.exportedAt,
    });
  };

  const onConfirm = () => {
    const target = pending;
    setPending(null);
    if (!target) return;
    void guarded(async () => {
      const { savedPrevious } = await applyBackup(target.file);
      setPrevious(await previousData());
      setMessage(t(savedPrevious ? 'backup.restored' : 'backup.restoredEmpty'));
    });
  };

  const summary = pending
    ? t('backup.summary', {
        habits: t('backup.habits', { count: pending.habits }),
        entries: t('backup.entries', { count: pending.entries }),
        date: dateOf(pending.exportedAt),
      })
    : '';

  return (
    <View style={{ gap: space.md }}>
      <View>
        <Text variant="label" accessibilityRole="header">
          {t('backup.title')}
        </Text>
        <Text variant="caption" color="inkMuted">
          {t('backup.caption')}
        </Text>
      </View>
      <Button
        label={t('backup.export')}
        tone="secondary"
        disabled={busy}
        onPress={() => void guarded(exportBackup)}
      />
      <Button
        label={t('backup.import')}
        tone="secondary"
        disabled={busy}
        onPress={() => void onImport()}
      />
      {previous ? (
        <View style={{ gap: space.xs }}>
          <Button
            label={t('backup.restorePrevious')}
            tone="secondary"
            disabled={busy}
            onPress={onRestorePrevious}
          />
          <Text variant="caption" color="inkMuted">
            {t('backup.restorePreviousCaption', { date: dateOf(previous.exportedAt) })}
          </Text>
        </View>
      ) : null}
      <View accessibilityLiveRegion="polite">
        {message ? <Text variant="caption">{message}</Text> : null}
      </View>
      <ConfirmDialog
        open={pending !== null}
        title={t('backup.confirmTitle')}
        body={t(hasHabits ? 'backup.confirmBody' : 'backup.confirmBodyEmpty', { summary })}
        cancelLabel={t('backup.cancel')}
        confirmLabel={t('backup.confirmAction')}
        destructive
        requireTyped={t('backup.typedWord')}
        typedLabel={t('backup.typedLabel')}
        onCancel={() => setPending(null)}
        onConfirm={onConfirm}
      />
    </View>
  );
}
