import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { t } from 'i18next';
import type { Repository } from '@/data/repository';
import {
  backupFileName,
  MAX_BACKUP_BYTES,
  parseBackup,
  snapshot,
  type BackupFile,
  type ParseResult,
} from './backupFile';

/** The data the last import replaced, kept in the app's private documents folder. */
export const SAFETY_COPY_NAME = 'previous-data.json';

const safetyCopy = (): File => new File(Paths.document, SAFETY_COPY_NAME);

/** Writes the whole of the person's data to the cache and opens the share sheet for it. */
export async function exportBackup(repo: Repository, now: Date): Promise<void> {
  const file = new File(Paths.cache, backupFileName(now));
  await file.write(JSON.stringify(snapshot(repo, now)));
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: t('backup.shareTitle'),
  });
}

/**
 * Lets the person pick a backup and reads it. Any file type can be picked (files from Drive often
 * report no JSON type): the content decides. A file that can't be read counts as damaged.
 */
export async function pickBackup(): Promise<{ status: 'cancelled' } | ParseResult> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) return { status: 'cancelled' };
  const asset = picked.assets[0];
  if (asset.size !== undefined && asset.size > MAX_BACKUP_BYTES) {
    return { ok: false, reason: 'tooLarge' };
  }
  let text: string;
  try {
    text = await new File(asset.uri).text();
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  return parseBackup(text);
}

/**
 * Replaces all of the person's data with a backup. When the phone has habits, they are first saved
 * as the safety copy: written in full beside the old one, then moved over it, so a failed write
 * keeps the older copy. If saving fails this rejects before anything changes. An empty phone writes
 * no safety copy, so it never overwrites an earlier useful one; `savedPrevious` says which happened.
 */
export async function applyBackup(
  repo: Repository,
  file: BackupFile,
  now: Date,
): Promise<{ savedPrevious: boolean }> {
  const savedPrevious = repo.loadAll().length > 0;
  if (savedPrevious) {
    const draft = new File(Paths.document, `${SAFETY_COPY_NAME}.tmp`);
    await draft.write(JSON.stringify(snapshot(repo, now)));
    await draft.move(safetyCopy(), { overwrite: true });
  }
  repo.replaceAll(file.data);
  return { savedPrevious };
}

/** The safety copy from the last import, or null when there is none or it can't be read. */
export async function previousData(): Promise<{ exportedAt: string; file: BackupFile } | null> {
  try {
    const copy = safetyCopy();
    if (!copy.exists) return null;
    const parsed = parseBackup(await copy.text());
    return parsed.ok ? { exportedAt: parsed.file.exportedAt, file: parsed.file } : null;
  } catch {
    return null;
  }
}
