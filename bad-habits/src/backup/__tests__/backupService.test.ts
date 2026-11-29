/** @jest-environment node */
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { createRepository, type Repository } from '@/data/repository';
import { initI18n } from '@/i18n';
import { makeHabit, makeLog, makeRevision } from '../../../test/factories';
import { createTestDb } from '../../../test/testDb';
import { MAX_BACKUP_BYTES, parseBackup, snapshot, type BackupFile } from '../backupFile';
import {
  applyBackup,
  exportBackup,
  pickBackup,
  previousData,
  SAFETY_COPY_NAME,
} from '../backupService';

/** The in-memory file system that jest.setup.ts puts behind expo-file-system. */
const mockFs = jest.requireMock<{
  __mock: { files: Map<string, string>; failNextWrite(): void };
}>('expo-file-system').__mock;

const mockShare = jest.mocked(Sharing.shareAsync);
const mockGetDocument = jest.mocked(DocumentPicker.getDocumentAsync);

const now = new Date(2026, 10, 29, 9);
const SAFETY_URI = `file:///document/${SAFETY_COPY_NAME}`;

let repo: Repository;
let other: BackupFile;

function repoWith(id: string): Repository {
  const r = createRepository(createTestDb());
  r.createHabit(makeHabit({ id, name: id }), makeRevision({ id: `rev-${id}`, habitId: id }), null);
  r.addLog(makeLog('2026-11-02', 10, id));
  r.setSetting('settings.currency', id === 'read' ? 'EUR' : 'USD');
  return r;
}

function readMockFile(name: RegExp): string {
  const entry = [...mockFs.files].find(([uri]) => name.test(uri));
  if (!entry) throw new Error(`no file matching ${name}`);
  return entry[1];
}

function pickFile(text: string, size = text.length): void {
  mockFs.files.set('file:///cache/picked.json', text);
  mockGetDocument.mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: 'file:///cache/picked.json', name: 'picked.json', size, lastModified: 0 }],
  });
}

beforeAll(() => initI18n());

beforeEach(() => {
  mockFs.files.clear();
  repo = repoWith('read');
  other = snapshot(repoWith('other'), now);
});

it('exports a dated JSON file and opens the share sheet', async () => {
  await exportBackup(repo, new Date(2026, 10, 29));
  expect(mockShare).toHaveBeenCalledWith(
    expect.stringMatching(/^file:\/\/\/cache\/bad-habits-backup-2026-11-29\.json$/),
    { mimeType: 'application/json', dialogTitle: 'Save or send your backup' },
  );
  const parsed = parseBackup(readMockFile(/bad-habits-backup/));
  expect(parsed.ok && parsed.file.data.habits.map((h) => h.id)).toEqual(['read']);
});

it('does nothing when the picker is cancelled', async () => {
  mockGetDocument.mockResolvedValueOnce({ canceled: true, assets: null });
  expect(await pickBackup()).toEqual({ status: 'cancelled' });
});

it('lets any file type be picked and reads the backup it holds', async () => {
  pickFile(JSON.stringify(other));
  const result = await pickBackup();
  expect(mockGetDocument).toHaveBeenLastCalledWith({ type: '*/*', copyToCacheDirectory: true });
  expect(result).toEqual(parseBackup(JSON.stringify(other)));
  expect(result).toMatchObject({ ok: true, summary: { habits: 1, entries: 1 } });
});

it('refuses a damaged file', async () => {
  pickFile('{"app": "bad-habits"');
  expect(await pickBackup()).toEqual({ ok: false, reason: 'invalid' });
});

it('refuses a file over 20 MB without reading it', async () => {
  pickFile(JSON.stringify(other), MAX_BACKUP_BYTES + 1);
  expect(await pickBackup()).toEqual({ ok: false, reason: 'tooLarge' });
});

it('refuses a picked file that cannot be read', async () => {
  mockGetDocument.mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: 'file:///cache/gone.json', name: 'gone.json', size: 10, lastModified: 0 }],
  });
  expect(await pickBackup()).toEqual({ ok: false, reason: 'invalid' });
});

it('saves a safety copy before replacing, and it can be restored', async () => {
  expect(await applyBackup(repo, other, now)).toEqual({ savedPrevious: true });
  expect(repo.loadAll().map((b) => b.habit.id)).toEqual(['other']);
  expect(repo.getSetting('settings.currency')).toBe('USD');

  const prev = await previousData();
  expect(prev?.exportedAt).toBe(now.toISOString());
  await applyBackup(repo, prev!.file, now);
  expect(repo.loadAll().map((b) => b.habit.id)).toEqual(['read']);
  expect(repo.getSetting('settings.currency')).toBe('EUR');
  // Restoring in turn kept the data it replaced.
  const again = await previousData();
  expect(again?.file.data.habits.map((h) => h.id)).toEqual(['other']);
});

it('skips the safety copy on an empty phone', async () => {
  await applyBackup(repo, other, now);
  const saved = mockFs.files.get(SAFETY_URI);
  const empty = createRepository(createTestDb());

  expect(await applyBackup(empty, snapshot(repoWith('third'), now), new Date(2026, 11, 1))).toEqual(
    { savedPrevious: false },
  );

  expect(empty.loadAll().map((b) => b.habit.id)).toEqual(['third']);
  expect(mockFs.files.get(SAFETY_URI)).toBe(saved);
});

it('stops without changes when the safety copy cannot be written', async () => {
  mockFs.failNextWrite();
  await expect(applyBackup(repo, other, now)).rejects.toThrow();
  expect(repo.loadAll().map((b) => b.habit.id)).toEqual(['read']);
  expect(repo.getSetting('settings.currency')).toBe('EUR');
});

it('keeps the older safety copy when a new one cannot be written', async () => {
  await applyBackup(repo, other, now);
  const saved = mockFs.files.get(SAFETY_URI);
  mockFs.failNextWrite();

  await expect(applyBackup(repo, snapshot(repoWith('third'), now), now)).rejects.toThrow();

  expect(mockFs.files.get(SAFETY_URI)).toBe(saved);
  expect(repo.loadAll().map((b) => b.habit.id)).toEqual(['other']);
});

it('writes the safety copy in full before it takes the place of the old one', async () => {
  await applyBackup(repo, other, now);
  expect([...mockFs.files.keys()].filter((uri) => uri.startsWith('file:///document/'))).toEqual([
    SAFETY_URI,
  ]);
});

it('has no previous data before the first import', async () => {
  expect(await previousData()).toBeNull();
});

it('has no previous data when the safety copy is damaged', async () => {
  mockFs.files.set(SAFETY_URI, 'not json');
  expect(await previousData()).toBeNull();
});
