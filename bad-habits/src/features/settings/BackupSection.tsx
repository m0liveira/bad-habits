import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { pickBackup, ProtectedCopyError, ReplacementRunningError } from '@/backup/backupService';
import type { BackupFile } from '@/backup/backupFile';
import { dataKind } from '@/backup/mockIds';
import { todayISO } from '@/lib/clock';
import { formatISODate } from '@/lib/format';
import { useAppStore } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Text } from '@/ui/Text';
import { DeleteAllRow } from './DeleteAllRow';

interface Pending {
  file: BackupFile;
  habits: number;
  entries: number;
  exportedAt: string;
  /** The file is the safety copy itself, not a picked one. */
  restoringPrevious: boolean;
}
interface Previous {
  exportedAt: string;
  file: BackupFile;
}

const dateOf = (iso: string) =>
  formatISODate(todayISO(new Date(iso)), { month: 'short', day: 'numeric' });

/** What to tell the person about an action that failed. */
export function failureKey(e: unknown) {
  if (e instanceof ProtectedCopyError) return 'backup.protected';
  if (e instanceof ReplacementRunningError) return 'backup.running';
  console.warn('Could not finish the action on your data.', e);
  return 'backup.failed';
}

/**
 * The rows of the Your data card: export, import, restore-previous-data and delete-all-data, with a
 * typed confirmation before anything is replaced or deleted. The safety copy is read again whenever
 * the Settings tab is shown, when Restore previous data is pressed and after every replacement.
 */
export function BackupSection() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const pathname = usePathname();
  const exportBackup = useAppStore((s) => s.exportBackup);
  const applyBackup = useAppStore((s) => s.applyBackup);
  const deleteAllData = useAppStore((s) => s.deleteAllData);
  const previousData = useAppStore((s) => s.previousData);
  const kind = useAppStore((s) => dataKind(Object.keys(s.bundles)));
  const replacements = useAppStore((s) => s.replacements);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [previous, setPrevious] = useState<Previous | null>(null);
  const [message, setMessage] = useState('');
  // Set at once, where `busy` waits for a render: a second press in between must not run.
  const running = useRef(false);
  const lastRead = useRef(0);

  /** Reads the safety copy; of reads that overlap, only the latest is kept. */
  const readPrevious = useCallback(async () => {
    const read = ++lastRead.current;
    const found = await previousData();
    if (read === lastRead.current) setPrevious(found);
    return found;
  }, [previousData]);

  // Adjusted while rendering: what the message says may be untrue by the next visit.
  const [seenPath, setSeenPath] = useState(pathname);
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    if (pathname === '/settings') setMessage('');
  }

  // Tab screens stay mounted, and another screen may have replaced the data meanwhile, or may end
  // a replacement only after this one is shown again.
  useEffect(() => {
    if (pathname === '/settings') void readPrevious();
  }, [pathname, replacements, readPrevious]);

  /** Runs one action at a time; the buttons are off until it ends. */
  const guarded = async (action: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setMessage('');
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setMessage(t(failureKey(e)));
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  /** Runs a replacement and reads the copy again even when it fails: it may be another one by then. */
  const replace = (
    action: () => Promise<{ savedPrevious: boolean }>,
    done: { saved: string; notSaved: string },
  ) =>
    guarded(async () => {
      const { savedPrevious } = await action().finally(readPrevious);
      setMessage(savedPrevious ? done.saved : done.notSaved);
    });

  const onImport = () =>
    guarded(async () => {
      const result = await pickBackup();
      if ('status' in result) return;
      if (!result.ok) {
        setMessage(t(`backup.${result.reason}`));
        return;
      }
      setPending({ file: result.file, ...result.summary, restoringPrevious: false });
    });

  const onRestorePrevious = () =>
    guarded(async () => {
      const found = await readPrevious();
      if (!found) {
        setMessage(t('backup.previousGone'));
        return;
      }
      const { habits, logs } = found.file.data;
      setPending({
        file: found.file,
        habits: habits.length,
        entries: logs.length,
        exportedAt: found.exportedAt,
        restoringPrevious: true,
      });
    });

  const onConfirm = () => {
    const target = pending;
    setPending(null);
    if (!target) return;
    void replace(
      () =>
        target.restoringPrevious
          ? applyBackup(target.file, { restoringPrevious: true })
          : applyBackup(target.file),
      { saved: t('backup.restored'), notSaved: t('backup.restoredEmpty') },
    );
  };

  const onDeleteAll = () =>
    void replace(deleteAllData, {
      saved: t('backup.deleted'),
      notSaved: t('backup.deletedNoCopy'),
    });

  // As in `applyBackup`: an empty phone and mockup data save no copy, nor does restoring the copy
  // over mockup and own habits together. The text must not promise one then.
  const savesCopy = kind === 'real' || (kind === 'mixed' && !pending?.restoringPrevious);
  const summary = pending
    ? t('backup.summary', {
        habits: t('backup.habits', { count: pending.habits }),
        entries: t('backup.entries', { count: pending.entries }),
        date: dateOf(pending.exportedAt),
      })
    : '';

  return (
    <View style={{ gap: space.md }}>
      <Text variant="caption" color="inkMuted">
        {t('backup.caption')}
      </Text>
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
            onPress={() => void onRestorePrevious()}
          />
          <Text variant="caption" color="inkMuted">
            {t('backup.restorePreviousCaption', { date: dateOf(previous.exportedAt) })}
          </Text>
        </View>
      ) : null}
      {/* Never two confirmations at once: an open Replace dialog counts as busy. */}
      <DeleteAllRow busy={busy || pending !== null} onConfirm={onDeleteAll} />
      <View accessibilityLiveRegion="polite">
        {message ? <Text variant="caption">{message}</Text> : null}
      </View>
      <ConfirmDialog
        open={pending !== null}
        title={t('backup.confirmTitle')}
        body={t(savesCopy ? 'backup.confirmBody' : 'backup.confirmBodyEmpty', { summary })}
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
