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

/**
 * Set from before a replacement writes the next copy until it commits. `replaceAll` clears every
 * setting that isn't a device key in its own transaction, so it must not become a device key: being
 * cleared is what says that the replace happened. Backups never hold it.
 */
export const COPY_PENDING_KEY = 'backup.copyPending';

const mainCopy = (): File => new File(Paths.document, SAFETY_COPY_NAME);
/** The copy of a replacement until it takes the main copy's place, after the commit. */
const nextCopy = (): File => new File(Paths.document, 'previous-data.next.json');

const isPending = (repo: Repository): boolean =>
  repo.getSetting<boolean>(COPY_PENDING_KEY) === true;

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

/** Another replacement is still running; this one changed nothing. */
export class ReplacementRunningError extends Error {
  constructor() {
    super('A replacement is already running');
    this.name = 'ReplacementRunningError';
  }
}

interface ApplyOptions {
  /** The backup is the safety copy itself, so mixed data may be replaced without a new copy. */
  restoringPrevious?: boolean;
}

/** `protected`: whole, but this version can't read it (a newer format, or too large). */
type SafetyCopy = { status: 'none' | 'damaged' | 'protected' } | { status: 'ok'; file: BackupFile };
type Unreadable = { status: 'unreadable'; error: unknown };

const isWhole = (copy: SafetyCopy): boolean => copy.status === 'ok' || copy.status === 'protected';

/** Rejects when the file exists but reading it fails, which says nothing about what it holds. */
async function readCopy(file: File): Promise<SafetyCopy> {
  if (!file.exists) return { status: 'none' };
  // The safety copy was made from this phone, so the volume budget for outside files doesn't apply.
  const parsed = parseBackup(await file.text(), undefined, { checkVolume: false });
  if (parsed.ok) return { status: 'ok', file: parsed.file };
  return { status: parsed.reason === 'invalid' ? 'damaged' : 'protected' };
}

/**
 * The one copy that counts: the next copy once its replace is committed, until it has taken the
 * main copy's place; otherwise the main copy. An uncommitted next copy is ignored, whole or not.
 */
async function readSafetyCopy(repo: Repository): Promise<SafetyCopy> {
  if (!isPending(repo)) {
    const next = await readCopy(nextCopy());
    if (isWhole(next)) return next;
  }
  return readCopy(mainCopy());
}

/** Forgets a replacement that never committed. The mark stays if its next copy can't be deleted. */
function dropNext(repo: Repository): void {
  const next = nextCopy();
  if (next.exists) next.delete();
  if (isPending(repo)) repo.setSetting(COPY_PENDING_KEY, false);
}

/**
 * Finishes or forgets what an earlier replacement left, without changing which copy counts. After
 * it there is no next copy and no mark; it rejects when it can't get there, as clearing the mark or
 * writing another copy would then make the wrong one count.
 */
async function settleCopies(repo: Repository): Promise<void> {
  if (!isPending(repo) && isWhole(await readCopy(nextCopy()))) {
    await nextCopy().move(mainCopy(), { overwrite: true });
  } else dropNext(repo);
}

/**
 * Whether a replacement saves the phone's data first. An empty phone and mockup data never do.
 * Throws when mixed data would take the place of a copy, or of one that couldn't be read.
 */
function savesCopy(repo: Repository, copy: SafetyCopy | Unreadable, opts: ApplyOptions): boolean {
  const kind = dataKind(repo.loadAll().map((b) => b.habit.id));
  if (kind === 'empty' || kind === 'mock') return false;
  if (kind === 'real') return true;
  if (copy.status === 'unreadable') throw copy.error;
  if (!isWhole(copy)) return true;
  if (opts.restoringPrevious) return false;
  throw new ProtectedCopyError();
}

/** There is one safety copy, so one replacement at a time. */
let replacing = false;

/**
 * Replaces all of the person's data with a backup. When the phone has habits of the person's own,
 * they are first saved as the next safety copy, checked to be restorable, which takes the place of
 * the older one only after the replace is committed. So a failure, or the app being killed, at any
 * point before the commit changes neither the data nor the copy, and after it the new copy counts
 * (see `readSafetyCopy`). An empty phone and mockup data write no safety copy, so they never
 * overwrite an earlier useful one; `savedPrevious` says which happened. Mixed data rejects with
 * ProtectedCopyError while there is a copy, unless that copy is what is being restored. A call made
 * while another runs rejects with ReplacementRunningError: its copy would replace the one the first
 * has just saved.
 */
export async function applyBackup(
  repo: Repository,
  file: BackupFile,
  now: Date,
  opts: ApplyOptions = {},
): Promise<{ savedPrevious: boolean }> {
  if (replacing) throw new ReplacementRunningError();
  replacing = true;
  let marked = false;
  try {
    await settleCopies(repo);
    const copy = await readSafetyCopy(repo).catch((error: unknown): Unreadable => ({
      status: 'unreadable',
      error,
    }));
    let saved: string | null = null;
    // Data may change while the copy is written; it is saved until the copy holds it as it is now.
    // Nothing is awaited between the last check and the replace.
    while (savesCopy(repo, copy, opts)) {
      const text = JSON.stringify(snapshot(repo, now));
      if (text === saved) break;
      // The phone's own data: every rule but the volume budget, which is for outside files.
      if (!parseBackup(text, undefined, { checkVolume: false }).ok)
        throw new Error('The copy could not be restored; nothing changed');
      if (!marked) repo.setSetting(COPY_PENDING_KEY, true);
      marked = true;
      await nextCopy().write(text);
      saved = text;
    }
    repo.replaceAll(file.data);
    if (saved !== null) await promote();
    return { savedPrevious: saved !== null };
  } catch (error) {
    if (marked) undoSave(repo);
    throw error;
  } finally {
    replacing = false;
  }
}

/** Until a failed promotion is finished, by the next replacement, the next copy is the one read. */
async function promote(): Promise<void> {
  try {
    await nextCopy().move(mainCopy(), { overwrite: true });
  } catch (e) {
    console.warn('Could not move the safety copy into place yet.', e);
  }
}

/** Leaves the copies as a failed replacement found them. What it can't do is settled next time. */
function undoSave(repo: Repository): void {
  try {
    // Without the mark the replace was committed after all, so its copy must stay.
    if (isPending(repo)) dropNext(repo);
  } catch (e) {
    console.warn('Could not drop the unused safety copy yet.', e);
  }
}

/** The safety copy from the last replacement, or null when there is none or it can't be read. */
export async function previousData(
  repo: Repository,
): Promise<{ exportedAt: string; file: BackupFile } | null> {
  try {
    const copy = await readSafetyCopy(repo);
    return copy.status === 'ok' ? { exportedAt: copy.file.exportedAt, file: copy.file } : null;
  } catch {
    return null;
  }
}
