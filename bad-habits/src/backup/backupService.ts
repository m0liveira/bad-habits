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
 * Set from just before a replacement touches the copies until it commits. `replaceAll` clears every
 * setting that isn't a device key in its own transaction, so it must not become a device key: being
 * cleared is what says that the replace happened. Backups never hold it.
 */
export const COPY_PENDING_KEY = 'backup.copyPending';

const safetyCopy = (): File => new File(Paths.document, SAFETY_COPY_NAME);
/** Where the older copy waits until the replace is done. */
const oldCopy = (): File => new File(Paths.document, `${SAFETY_COPY_NAME}.old`);
const draftCopy = (): File => new File(Paths.document, `${SAFETY_COPY_NAME}.tmp`);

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
  const parsed = parseBackup(await file.text());
  if (parsed.ok) return { status: 'ok', file: parsed.file };
  return { status: parsed.reason === 'invalid' ? 'damaged' : 'protected' };
}

/** The main copy, or the set-aside one when the main one is missing or damaged. */
async function readSafetyCopy(): Promise<SafetyCopy> {
  const main = await readCopy(safetyCopy());
  if (isWhole(main)) return main;
  const old = await readCopy(oldCopy());
  return isWhole(old) ? old : main;
}

/** Deletes a leftover. One that can't be deleted is left for the next replacement. */
function discard(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch (e) {
    console.warn('Could not delete a leftover of the safety copy.', e);
  }
}

/**
 * Leaves one copy where a replacement was cut short (the app was killed, or its put-back failed).
 * The set-aside copy goes back when that replacement never happened, or when the main copy is not
 * whole; otherwise it is stale and goes. Rejects when it can't, as a stale one must not stay.
 */
async function settleCopies(repo: Repository): Promise<void> {
  const pending = repo.getSetting<boolean>(COPY_PENDING_KEY) === true;
  const old = oldCopy();
  if (old.exists) {
    const putBack =
      isWhole(await readCopy(old)) && (pending || !isWhole(await readCopy(safetyCopy())));
    if (putBack) await old.move(safetyCopy(), { overwrite: true });
    else old.delete();
  }
  if (pending) repo.setSetting(COPY_PENDING_KEY, false);
}

/** Puts the copies back as a failed replacement found them. What it can't do is settled next time. */
async function undoSave(repo: Repository, setsAside: boolean): Promise<void> {
  try {
    // Not pending: the replace was committed after all, so the new copy must stay.
    if (repo.getSetting<boolean>(COPY_PENDING_KEY) !== true) return;
    if (!setsAside && safetyCopy().exists) safetyCopy().delete();
    await settleCopies(repo);
  } catch (e) {
    console.warn('Could not put the safety copy back yet.', e);
  }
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
 * they are first saved as the safety copy: written in full as a draft, checked to be restorable,
 * and moved into place once the older copy is set aside. The older copy is deleted only after the
 * replace is done, and goes back if anything fails, so a failure changes neither the data nor the
 * copy. An empty phone and mockup data write no safety copy, so they never overwrite an earlier
 * useful one; `savedPrevious` says which happened. Mixed data rejects with ProtectedCopyError while
 * there is a copy, unless that copy is what is being restored. A call made while another runs
 * rejects with ReplacementRunningError: its copy would replace the one the first has just saved.
 *
 * If the app is killed after the new copy is in place but before the replace, both copies are kept:
 * the new one, equal to the data still on the phone, is the one read, and the next replacement puts
 * the older one back before it starts.
 */
export async function applyBackup(
  repo: Repository,
  file: BackupFile,
  now: Date,
  opts: ApplyOptions = {},
): Promise<{ savedPrevious: boolean }> {
  if (replacing) throw new ReplacementRunningError();
  replacing = true;
  let touched = false;
  let setsAside = false;
  try {
    await settleCopies(repo);
    const copy = await readSafetyCopy().catch((error: unknown): Unreadable => ({
      status: 'unreadable',
      error,
    }));
    // A damaged copy is not worth keeping; one that could not be read may be.
    setsAside = copy.status === 'unreadable' || isWhole(copy);
    let saved: string | null = null;
    // Data may change while the copy is written; it is saved until the copy holds it as it is now.
    // Nothing is awaited between the last check and the replace.
    while (savesCopy(repo, copy, opts)) {
      const text = JSON.stringify(snapshot(repo, now));
      if (text === saved) break;
      if (!parseBackup(text).ok) throw new Error('The copy could not be restored; nothing changed');
      await draftCopy().write(text);
      if (saved === null) {
        repo.setSetting(COPY_PENDING_KEY, true);
        touched = true;
        if (setsAside) await safetyCopy().move(oldCopy(), { overwrite: true });
      }
      await draftCopy().move(safetyCopy(), { overwrite: true });
      saved = text;
    }
    repo.replaceAll(file.data);
    discard(oldCopy());
    return { savedPrevious: saved !== null };
  } catch (error) {
    if (touched) await undoSave(repo, setsAside);
    throw error;
  } finally {
    discard(draftCopy());
    replacing = false;
  }
}

/**
 * The safety copy from the last replacement, or null when there is none or it can't be read. The
 * set-aside copy stands in when the main one is missing or damaged.
 */
export async function previousData(): Promise<{ exportedAt: string; file: BackupFile } | null> {
  try {
    const copy = await readSafetyCopy();
    return copy.status === 'ok' ? { exportedAt: copy.file.exportedAt, file: copy.file } : null;
  } catch {
    return null;
  }
}
