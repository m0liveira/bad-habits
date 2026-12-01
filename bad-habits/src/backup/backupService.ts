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
import { dataKind } from './mockIds';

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

/** The phone mixes mockup data with the person's, and saving both would overwrite the safety copy. */
export class ProtectedCopyError extends Error {
  constructor() {
    super('The safety copy is kept from being replaced by mockup data');
    this.name = 'ProtectedCopyError';
  }
}

interface ApplyOptions {
  /** The backup is the safety copy itself, so mixed data may be replaced without a new copy. */
  restoringPrevious?: boolean;
}

/**
 * Whether a replacement saves the phone's data first. An empty phone and mockup data never do.
 * Throws when mixed data would take the place of a copy.
 */
function savesCopy(repo: Repository, hasCopy: boolean, opts: ApplyOptions): boolean {
  const kind = dataKind(repo.loadAll().map((b) => b.habit.id));
  if (kind === 'empty' || kind === 'mock') return false;
  if (kind === 'real' || !hasCopy) return true;
  if (opts.restoringPrevious) return false;
  throw new ProtectedCopyError();
}

/** There is one safety copy, so one replacement at a time. */
let replacing = false;

/**
 * Replaces all of the person's data with a backup. When the phone has habits of the person's own,
 * they are first saved as the safety copy: written in full beside the old one, then moved over it,
 * so a failed write keeps the older copy. If saving fails this rejects before anything changes. An
 * empty phone and mockup data write no safety copy, so they never overwrite an earlier useful one;
 * `savedPrevious` says which happened. Mixed data rejects with ProtectedCopyError while a copy can
 * be read, unless that copy is what is being restored. A call made while another runs is refused:
 * its copy would replace the one the first has just saved.
 */
export async function applyBackup(
  repo: Repository,
  file: BackupFile,
  now: Date,
  opts: ApplyOptions = {},
): Promise<{ savedPrevious: boolean }> {
  if (replacing) throw new Error('A replacement is already running');
  replacing = true;
  try {
    const hasCopy = (await previousData()) !== null;
    let saved: string | null = null;
    // Data may change while the copy is written; it is saved until the copy holds it as it is now.
    // Nothing is awaited between the last check and the replace.
    while (savesCopy(repo, hasCopy, opts)) {
      const text = JSON.stringify(snapshot(repo, now));
      if (text === saved) break;
      const draft = new File(Paths.document, `${SAFETY_COPY_NAME}.tmp`);
      await draft.write(text);
      await draft.move(safetyCopy(), { overwrite: true });
      saved = text;
    }
    repo.replaceAll(file.data);
    return { savedPrevious: saved !== null };
  } finally {
    replacing = false;
  }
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
