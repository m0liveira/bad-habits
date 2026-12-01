import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { dataKind } from '@/backup/mockIds';
import { useAppStore } from '@/state/store';
import { Button } from '@/ui/Button';
import { ConfirmDialog } from '@/ui/ConfirmDialog';

/**
 * Delete all data: the button and its typed confirmation, which says whether a copy is saved first.
 * Off with no habits, and while another action runs (`busy`), which also closes the dialog.
 */
export function DeleteAllRow(p: { busy: boolean; onConfirm(): void }) {
  const { t } = useTranslation();
  const kind = useAppStore((s) => dataKind(Object.keys(s.bundles)));
  const [open, setOpen] = useState(false);
  // Adjusted while rendering: two rows pressed in the same moment must not both stay open.
  if (open && p.busy) setOpen(false);

  return (
    <>
      <Button
        label={t('backup.deleteAll')}
        tone="danger"
        disabled={p.busy || kind === 'empty'}
        onPress={() => setOpen(true)}
      />
      <ConfirmDialog
        open={open}
        title={t('backup.deleteTitle')}
        body={t(kind === 'mock' ? 'backup.deleteBodyNoCopy' : 'backup.deleteBody')}
        cancelLabel={t('backup.cancel')}
        confirmLabel={t('backup.deleteAction')}
        destructive
        requireTyped={t('backup.deleteTypedWord')}
        typedLabel={t('backup.deleteTypedLabel')}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          p.onConfirm();
        }}
      />
    </>
  );
}
