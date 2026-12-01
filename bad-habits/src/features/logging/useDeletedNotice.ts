import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LogEntry } from '@/domain/types';
import { useAppStore, useStoreApi } from '@/state/store';
import { deletedEntries, restorable, restoreEntries, type DeletedEntry } from './restoreEntries';

type Notice = { id: number; message: string } | { id: number; deleted: DeletedEntry[] };

/**
 * The one notice of a screen: a plain message, or deleted entries that Undo can restore. A new
 * notice replaces the old one. `hold` says what Undo holds when entries are deleted while others
 * still wait for it; without it only the newest deletion is held. The screen renders
 * `<Snackbar key={noticeId} {...snackbar} />`; the key gives every notice its own timer.
 */
export function useDeletedNotice(
  hold?: (held: readonly DeletedEntry[], next: readonly DeletedEntry[]) => DeletedEntry[],
): {
  showNotice(message: string): void;
  onDeleted(entries: LogEntry[]): void;
  noticeId: number | undefined;
  snackbar: {
    message: string;
    actionLabel?: string;
    visible: boolean;
    onAction(): void;
    onHide(): void;
  };
} {
  const { t } = useTranslation();
  const store = useStoreApi();
  const bundles = useAppStore((s) => s.bundles);
  const [notice, setNotice] = useState<Notice | null>(null);
  const seq = useRef(0);

  const deleted = notice && 'deleted' in notice ? notice.deleted : null;
  // What Undo can no longer put back is let go of for good, so it never returns with a later change.
  if (notice && deleted) {
    const left = restorable(bundles, deleted);
    if (left.length === 0) setNotice(null);
    else if (left.length < deleted.length) setNotice({ id: notice.id, deleted: left });
  }

  const showNotice = useCallback((message: string) => {
    setNotice({ id: ++seq.current, message });
  }, []);
  const onDeleted = useCallback(
    (entries: LogEntry[]) => {
      const id = ++seq.current;
      const next = deletedEntries(store, entries);
      setNotice((n) => {
        const held = n && 'deleted' in n ? n.deleted : [];
        return { id, deleted: hold ? hold(held, next) : next };
      });
    },
    [store, hold],
  );

  return {
    showNotice,
    onDeleted,
    noticeId: notice?.id,
    snackbar: {
      message: deleted
        ? t('day.entriesDeleted', { count: deleted.length })
        : notice && 'message' in notice
          ? notice.message
          : '',
      actionLabel: deleted ? t('day.undo') : undefined,
      visible: notice !== null,
      onAction: () => {
        if (deleted) restoreEntries(store, deleted);
        setNotice(null);
      },
      onHide: () => setNotice(null),
    },
  };
}
