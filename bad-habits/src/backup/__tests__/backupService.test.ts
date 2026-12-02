/** @jest-environment node */
import * as DocumentPicker from 'expo-document-picker';
import { sql } from 'drizzle-orm';
import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { createRepository, type Repository } from '@/data/repository';
import { initI18n } from '@/i18n';
import { makeHabit, makeLog, makeRevision } from '../../../test/factories';
import { createTestDb } from '../../../test/testDb';
import {
  emptyBackup,
  MAX_BACKUP_BYTES,
  parseBackup,
  snapshot,
  type BackupFile,
} from '../backupFile';
import {
  applyBackup,
  exportBackup,
  pickBackup,
  previousData,
  ProtectedCopyError,
  ReplacementRunningError,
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

  const prev = await previousData(repo);
  expect(prev?.exportedAt).toBe(now.toISOString());
  await applyBackup(repo, prev!.file, now);
  expect(repo.loadAll().map((b) => b.habit.id)).toEqual(['read']);
  expect(repo.getSetting('settings.currency')).toBe('EUR');
  // Restoring in turn kept the data it replaced.
  const again = await previousData(repo);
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
  expect(await previousData(repo)).toBeNull();
});

it('has no previous data when the safety copy is damaged', async () => {
  mockFs.files.set(SAFETY_URI, 'not json');
  expect(await previousData(repo)).toBeNull();
});

const fileOf = (id: string): BackupFile => snapshot(repoWith(id), now);
const addHabit = (id: string): void =>
  repo.createHabit(
    makeHabit({ id, name: id }),
    makeRevision({ id: `rev-${id}`, habitId: id }),
    null,
  );
const habitIds = (): string[] => repo.loadAll().map((b) => b.habit.id);
const copyIds = async (): Promise<string[] | undefined> =>
  (await previousData(repo))?.file.data.habits.map((h) => h.id);

it('the empty backup is a valid file with nothing in it', () => {
  const file = emptyBackup(now);
  expect(parseBackup(JSON.stringify(file))).toEqual({
    ok: true,
    file,
    summary: { habits: 0, entries: 0, exportedAt: now.toISOString() },
  });
  expect(file.data.settings).toEqual({});
});

describe('the safety copy and mockup data', () => {
  /** Real data replaced by mockup data, then a habit of the person's own beside it. */
  const mixWithCopy = async (): Promise<void> => {
    await applyBackup(repo, fileOf('mock-a'), now);
    addHabit('mine');
  };
  const state = () => ({ data: snapshot(repo, now), files: [...mockFs.files] });

  it('mockup data never replaces the safety copy', async () => {
    const saved: boolean[] = [];
    const steps = [
      fileOf('mock-a'),
      emptyBackup(now),
      fileOf('mock-b'),
      fileOf('mock-c'),
      fileOf('imported'),
    ];
    for (const file of steps) {
      saved.push((await applyBackup(repo, file, now)).savedPrevious);
      expect(await copyIds()).toEqual(['read']);
    }
    expect(saved).toEqual([true, false, false, false, false]);
    expect(habitIds()).toEqual(['imported']);
  });

  it('real data deleted through the empty backup is in the copy', async () => {
    expect(await applyBackup(repo, emptyBackup(now), now)).toEqual({ savedPrevious: true });
    expect(habitIds()).toEqual([]);
    expect(await copyIds()).toEqual(['read']);

    const copy = await previousData(repo);
    await applyBackup(repo, copy!.file, now, { restoringPrevious: true });
    expect(habitIds()).toEqual(['read']);
    expect(repo.getSetting('settings.currency')).toBe('EUR');
  });

  it.each([
    ['an import', () => other],
    ['a delete', () => emptyBackup(now)],
    ['a second load', () => fileOf('mock-b')],
  ])('mixed data with a copy refuses and changes nothing: %s', async (_, file) => {
    await mixWithCopy();
    const before = state();

    await expect(applyBackup(repo, file(), now)).rejects.toBeInstanceOf(ProtectedCopyError);

    expect(state()).toEqual(before);
    expect(await copyIds()).toEqual(['read']);
  });

  it('mixed data without a copy is saved as usual', async () => {
    addHabit('mock-a');
    expect(await applyBackup(repo, other, now)).toEqual({ savedPrevious: true });
    expect(habitIds()).toEqual(['other']);
    expect((await copyIds())?.sort()).toEqual(['mock-a', 'read']);
  });

  it("an unreadable copy doesn't count as one", async () => {
    await mixWithCopy();
    mockFs.files.set(SAFETY_URI, 'not json');
    expect(await applyBackup(repo, other, now)).toEqual({ savedPrevious: true });
    expect((await copyIds())?.sort()).toEqual(['mine', 'mock-a']);
  });

  it('restoring previous over mixed data keeps the copy', async () => {
    await mixWithCopy();
    const text = mockFs.files.get(SAFETY_URI);
    const copy = await previousData(repo);

    expect(await applyBackup(repo, copy!.file, now, { restoringPrevious: true })).toEqual({
      savedPrevious: false,
    });

    expect(habitIds()).toEqual(['read']);
    expect(mockFs.files.get(SAFETY_URI)).toBe(text);
  });

  it('restoring previous over real data still saves it', async () => {
    await applyBackup(repo, other, now);
    const copy = await previousData(repo);

    expect(await applyBackup(repo, copy!.file, now, { restoringPrevious: true })).toEqual({
      savedPrevious: true,
    });

    expect(habitIds()).toEqual(['read']);
    expect(await copyIds()).toEqual(['other']);
  });

  it('deleting mockup data habits one by one makes the phone usable again', async () => {
    await mixWithCopy();
    addHabit('mock-b');
    repo.deleteHabit('mock-a');
    await expect(applyBackup(repo, other, now)).rejects.toBeInstanceOf(ProtectedCopyError);
    repo.deleteHabit('mock-b');

    expect(await applyBackup(repo, other, now)).toEqual({ savedPrevious: true });

    expect(habitIds()).toEqual(['other']);
    expect(await copyIds()).toEqual(['mine']);
  });

  it('a first habit on an emptied phone is real data, copied over the older copy', async () => {
    await applyBackup(repo, emptyBackup(now), now);
    addHabit('first');
    expect(await applyBackup(repo, other, now)).toEqual({ savedPrevious: true });
    expect(await copyIds()).toEqual(['first']);
  });

  it('a habit made while the copy is being read still counts', async () => {
    await applyBackup(repo, fileOf('mock-a'), now);
    const running = applyBackup(repo, emptyBackup(now), now);
    addHabit('mine');
    await expect(running).rejects.toBeInstanceOf(ProtectedCopyError);
    expect(habitIds()).toContain('mine');
    expect(await copyIds()).toEqual(['read']);
  });
});

describe.each([
  ['an import', () => other],
  ['a delete', () => emptyBackup(now)],
])('failures and overlaps of %s', (_, file) => {
  it('a failed copy changes nothing', async () => {
    await applyBackup(repo, fileOf('third'), now);
    const copy = mockFs.files.get(SAFETY_URI);
    const before = snapshot(repo, now);
    mockFs.failNextWrite();

    await expect(applyBackup(repo, file(), now)).rejects.toThrow('No space left');

    expect(snapshot(repo, now)).toEqual(before);
    expect(mockFs.files.get(SAFETY_URI)).toBe(copy);
  });

  it.each([
    ['without a copy there is none after', null],
    ['an older copy stays', 'older'],
  ])('a failed replace keeps the data: %s', async (_case, older) => {
    const db = createTestDb();
    repo = createRepository(db);
    addHabit('kept');
    repo.setSetting('settings.currency', 'GBP');
    if (older) mockFs.files.set(SAFETY_URI, JSON.stringify(fileOf(older)));
    const before = snapshot(repo, now);
    const files = [...mockFs.files];
    // Settings are cleared last, so this fails once every habit is already deleted.
    db.run(
      sql`CREATE TRIGGER block BEFORE DELETE ON settings BEGIN SELECT RAISE(ABORT, 'disk'); END`,
    );

    await expect(applyBackup(repo, file(), now)).rejects.toThrow();

    expect(snapshot(repo, now)).toEqual(before);
    expect([...mockFs.files]).toEqual(files);
  });

  it('a second replacement started meanwhile is refused, and the copy holds the first data', async () => {
    const first = applyBackup(repo, file(), now);
    await expect(applyBackup(repo, fileOf('third'), now)).rejects.toBeInstanceOf(
      ReplacementRunningError,
    );
    expect(await first).toEqual({ savedPrevious: true });
    expect(habitIds()).toEqual(file().data.habits.map((h) => h.id));
    expect(await copyIds()).toEqual(['read']);
  });

  it('can be tried again after a failure', async () => {
    mockFs.failNextWrite();
    await expect(applyBackup(repo, file(), now)).rejects.toThrow('No space left');
    expect(await applyBackup(repo, file(), now)).toEqual({ savedPrevious: true });
  });

  // The move comes after the replace: nothing is awaited between the last write and the replace.
  it('an entry logged during the write of the copy is in it', async () => {
    const original = File.prototype.write as (...args: unknown[]) => unknown;
    const spy = jest.spyOn(File.prototype, 'write') as unknown as jest.SpyInstance;
    spy.mockImplementationOnce(async function (this: File, ...args: unknown[]) {
      await original.apply(this, args);
      repo.addLog({ ...makeLog('2026-11-03', 7, 'read'), id: 'late' });
    });
    await applyBackup(repo, file(), now);
    spy.mockRestore();
    expect((await previousData(repo))?.file.data.logs.map((l) => l.id)).toContain('late');
  });
});

describe('a phone holding more data than the volume budget for outside files', () => {
  /** 100 daily habits from 2000: far over the budget a picked file is held to. */
  const heavyPhone = (): void => {
    repo = createRepository(createTestDb());
    for (let i = 0; i < 100; i++) {
      const id = `heavy-${i}`;
      repo.createHabit(
        makeHabit({ id, name: id, createdOn: '2000-01-01', sortOrder: i }),
        makeRevision({ id: `rev-${id}`, habitId: id, effectiveFrom: '2000-01-01' }),
        null,
      );
    }
  };

  it('a file with the same data is still refused when picked', async () => {
    heavyPhone();
    pickFile(JSON.stringify(snapshot(repo, now)));
    expect(await pickBackup()).toEqual({ ok: false, reason: 'invalid' });
  });

  it('can still import a small file', async () => {
    heavyPhone();
    expect(await applyBackup(repo, other, now)).toEqual({ savedPrevious: true });
    expect(habitIds()).toEqual(['other']);
  });

  it('can still delete all', async () => {
    heavyPhone();
    expect(await applyBackup(repo, emptyBackup(now), now)).toEqual({ savedPrevious: true });
    expect(habitIds()).toEqual([]);
  });

  it('can still restore the previous data', async () => {
    heavyPhone();
    await applyBackup(repo, other, now);
    const copy = await previousData(repo);
    expect(copy?.file.data.habits).toHaveLength(100);
    await applyBackup(repo, copy!.file, now, { restoringPrevious: true });
    expect(habitIds()).toHaveLength(100);
  });
});
