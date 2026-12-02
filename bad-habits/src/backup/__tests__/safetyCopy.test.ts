/** @jest-environment node */
import { File } from 'expo-file-system';
import { createRepository, type Repository } from '@/data/repository';
import { initI18n } from '@/i18n';
import { makeHabit, makeLog, makeRevision } from '../../../test/factories';
import { createTestDb } from '../../../test/testDb';
import { emptyBackup, MAX_BACKUP_BYTES, snapshot, type BackupFile } from '../backupFile';
import {
  applyBackup,
  COPY_PENDING_KEY,
  previousData,
  ProtectedCopyError,
  SAFETY_COPY_NAME,
} from '../backupService';

const mockFs = jest.requireMock<{ __mock: { files: Map<string, string> } }>(
  'expo-file-system',
).__mock;

const now = new Date(2026, 10, 29, 9);
const SAFETY_URI = `file:///document/${SAFETY_COPY_NAME}`;
const NEXT_URI = 'file:///document/previous-data.next.json';

function addHabit(to: Repository, id: string): void {
  to.createHabit(makeHabit({ id, name: id }), makeRevision({ id: `rev-${id}`, habitId: id }), null);
}

function repoWith(...ids: string[]): Repository {
  const r = createRepository(createTestDb());
  ids.forEach((id) => addHabit(r, id));
  return r;
}

const fileOf = (id: string): BackupFile => snapshot(repoWith(id), now);
const textOf = (id: string): string => JSON.stringify(fileOf(id));
const failingReplace = (of: Repository): Repository => ({
  ...of,
  replaceAll: () => {
    throw new Error('replace failed');
  },
});

let repo: Repository;

const habitIds = (of: Repository = repo): string[] => of.loadAll().map((b) => b.habit.id);
const copyIds = async (of: Repository = repo): Promise<string[] | undefined> =>
  (await previousData(of))?.file.data.habits.map((h) => h.id);
const documents = (): [string, string][] =>
  [...mockFs.files].filter(([uri]) => uri.startsWith('file:///document/'));

type Move = (this: File, to: File, options?: { overwrite?: boolean }) => Promise<void>;

/** Every move goes through `around`, which does the real one by calling `move`. */
function spyMove(around: (from: string, to: string, move: () => Promise<void>) => Promise<void>) {
  const original = File.prototype.move as Move;
  const replacement: Move = async function (this: File, to: File, options) {
    await around(this.uri, to.uri, () => original.call(this, to, options));
  };
  return jest
    .spyOn(File.prototype, 'move')
    .mockImplementation(replacement as typeof File.prototype.move);
}

const failDeletes = () =>
  jest.spyOn(File.prototype, 'delete').mockImplementation(() => {
    throw new Error('delete failed');
  });

/** The phone as a kill leaves it: its files, its habits, and whether the replace was committed. */
interface Kill {
  files: [string, string][];
  ids: string[];
  pending: boolean;
  committed: boolean;
}

/** Puts a killed phone back: the files in the mock file system, the rest in a new database. */
function phoneAt(kill: Kill): Repository {
  mockFs.files.clear();
  for (const [uri, content] of kill.files) mockFs.files.set(uri, content);
  const r = repoWith(...kill.ids);
  if (kill.pending) r.setSetting(COPY_PENDING_KEY, true);
  return r;
}

/**
 * Replaces the data of `of` and records the phone before and after every step, the middle of a
 * write, a move that has only deleted its destination, and a delete included. `lateLog` adds an
 * entry during the first write, so that the copy is written twice.
 */
async function killsOf(
  of: Repository,
  file: BackupFile,
  opts?: { restoringPrevious?: boolean },
  lateLog?: string,
): Promise<Kill[]> {
  const kills: Kill[] = [];
  let committed = false;
  let late = lateLog;
  const record = (): void => {
    kills.push({
      files: documents(),
      ids: habitIds(of),
      pending: of.getSetting(COPY_PENDING_KEY) === true,
      committed,
    });
  };
  const watched: Repository = {
    ...of,
    setSetting(key, value) {
      record();
      of.setSetting(key, value);
      record();
    },
    replaceAll(data) {
      record();
      of.replaceAll(data);
      committed = true;
      record();
    },
  };
  spyMove(async (_from, to, move) => {
    record();
    mockFs.files.delete(to);
    record();
    await move();
    record();
  });
  jest.spyOn(File.prototype, 'delete').mockImplementation(function (this: File) {
    record();
    mockFs.files.delete(this.uri);
    record();
  });
  jest.spyOn(File.prototype, 'write').mockImplementation(async function (
    this: File,
    ...args: unknown[]
  ) {
    mockFs.files.set(this.uri, '{"cut');
    record();
    if (late) of.addLog(makeLog('2026-11-03', 7, late));
    late = undefined;
    mockFs.files.set(this.uri, args[0] as string);
    record();
  } as typeof File.prototype.write);
  record();
  await applyBackup(watched, file, now, opts);
  record();
  jest.restoreAllMocks();
  return kills;
}

beforeAll(() => initI18n());

beforeEach(() => {
  mockFs.files.clear();
  repo = repoWith('read');
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('which copies count', () => {
  it.each([undefined, { restoringPrevious: true }])(
    'a copy that cannot be read is kept on mixed data (%p)',
    async (opts) => {
      addHabit(repo, 'mock-a');
      mockFs.files.set(SAFETY_URI, textOf('older'));
      const before = { data: snapshot(repo, now), files: documents() };
      jest.spyOn(File.prototype, 'text').mockRejectedValueOnce(new Error('I/O'));

      await expect(applyBackup(repo, fileOf('other'), now, opts)).rejects.toThrow('I/O');

      expect({ data: snapshot(repo, now), files: documents() }).toEqual(before);
    },
  );

  it('a copy that cannot be read does not stop real data from being saved', async () => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    jest.spyOn(File.prototype, 'text').mockRejectedValueOnce(new Error('I/O'));
    expect(await applyBackup(repo, fileOf('other'), now)).toEqual({ savedPrevious: true });
    expect(await copyIds()).toEqual(['read']);
  });

  it.each([
    ['of a newer format', () => textOf('older').replace('"format":1', '"format":2')],
    ['that is too large', () => ' '.repeat(MAX_BACKUP_BYTES + 1)],
  ])('a copy %s is protected, though the UI cannot offer it', async (_, content) => {
    addHabit(repo, 'mock-a');
    mockFs.files.set(SAFETY_URI, content());
    const before = snapshot(repo, now);

    await expect(applyBackup(repo, fileOf('other'), now)).rejects.toBeInstanceOf(
      ProtectedCopyError,
    );

    expect(snapshot(repo, now)).toEqual(before);
    expect(mockFs.files.get(SAFETY_URI) === content()).toBe(true);
    expect(await previousData(repo)).toBeNull();
  });

  it.each([
    ['too large', () => repo.updateHabitMeta('read', { why: 'x'.repeat(MAX_BACKUP_BYTES) })],
    ['not valid', () => repo.setSetting('settings.currency', 'XXX')],
  ])('data whose copy would be %s is not replaced', async (_, spoil) => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    const files = documents();
    spoil();

    await expect(applyBackup(repo, fileOf('other'), now)).rejects.toThrow('could not be restored');

    expect(habitIds()).toEqual(['read']);
    expect(documents()).toEqual(files);
  });

  it.each([
    ['the next copy while the replace is not committed', true, () => textOf('next'), ['older']],
    ['a cut-short next copy', false, () => '{"cut', ['older']],
  ])('%s is never offered', async (_, pending, next, expected) => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    mockFs.files.set(NEXT_URI, next());
    if (pending) repo.setSetting(COPY_PENDING_KEY, true);
    expect(await copyIds()).toEqual(expected);
  });

  it('a whole next copy is the one once the replace is committed', async () => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    mockFs.files.set(NEXT_URI, textOf('next'));
    expect(await copyIds()).toEqual(['next']);
    addHabit(repo, 'mock-a');
    await expect(applyBackup(repo, fileOf('other'), now)).rejects.toBeInstanceOf(
      ProtectedCopyError,
    );
    expect(await copyIds()).toEqual(['next']);
  });

  it('an uncommitted next copy protects nothing', async () => {
    addHabit(repo, 'mock-a');
    mockFs.files.set(NEXT_URI, textOf('next'));
    repo.setSetting(COPY_PENDING_KEY, true);
    expect(await previousData(repo)).toBeNull();
    expect(await applyBackup(repo, fileOf('other'), now)).toEqual({ savedPrevious: true });
    expect(await copyIds()).toEqual(['read', 'mock-a']);
  });
});

describe('the older copy until the replace is committed', () => {
  it('restoring the copy with a failing replace leaves it as it was', async () => {
    await applyBackup(repo, emptyBackup(now), now);
    addHabit(repo, 'first');
    const before = documents();
    const copy = await previousData(repo);
    const opts = { restoringPrevious: true };

    await expect(applyBackup(failingReplace(repo), copy!.file, now, opts)).rejects.toThrow(
      'replace failed',
    );

    expect(documents()).toEqual(before);
    expect(habitIds()).toEqual(['first']);
    expect(repo.getSetting(COPY_PENDING_KEY)).not.toBe(true);
    // Trying again works, and only then is the older copy gone.
    await applyBackup(repo, copy!.file, now, opts);
    expect(habitIds()).toEqual(['read']);
    expect(await copyIds()).toEqual(['first']);
    expect(documents()).toHaveLength(1);
  });

  it('the main copy is not touched before the replace', async () => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    let main: string | undefined;
    const watched: Repository = {
      ...repo,
      replaceAll(data) {
        main = mockFs.files.get(SAFETY_URI);
        repo.replaceAll(data);
      },
    };
    await applyBackup(watched, fileOf('other'), now);
    expect(main).toBe(textOf('older'));
    expect(await copyIds()).toEqual(['read']);
  });

  it('a failing replace with no copy before leaves none, so mixed data can be tried again', async () => {
    addHabit(repo, 'mock-a');
    await expect(applyBackup(failingReplace(repo), fileOf('other'), now)).rejects.toThrow(
      'replace failed',
    );
    expect(documents()).toEqual([]);
    expect(await applyBackup(repo, fileOf('other'), now)).toEqual({ savedPrevious: true });
  });

  it('a failed write whose draft cannot be dropped keeps the first error and the older copy', async () => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    const deletes = failDeletes();
    await expect(applyBackup(failingReplace(repo), fileOf('other'), now)).rejects.toThrow(
      'replace failed',
    );
    // The next copy is whole and still there, so the mark must stay for it to be ignored.
    expect(mockFs.files.has(NEXT_URI)).toBe(true);
    expect(repo.getSetting(COPY_PENDING_KEY)).toBe(true);
    expect(await copyIds()).toEqual(['older']);

    deletes.mockRestore();
    await applyBackup(repo, fileOf('other'), now);
    expect(await copyIds()).toEqual(['read']);
    expect(documents()).toHaveLength(1);
  });

  it.each([
    ['real', ['read'], undefined],
    ['no', [], undefined],
    ['mockup', ['mock-a'], undefined],
    ['mixed, restoring', ['read', 'mock-a'], { restoringPrevious: true }],
  ])('a stale next copy that cannot be dropped refuses: %s data', async (_, ids, opts) => {
    repo = repoWith(...ids);
    mockFs.files.set(SAFETY_URI, textOf('older'));
    mockFs.files.set(NEXT_URI, textOf('stale'));
    repo.setSetting(COPY_PENDING_KEY, true);
    const before = documents();
    failDeletes();

    await expect(applyBackup(repo, fileOf('other'), now, opts)).rejects.toThrow('delete failed');

    expect(habitIds().sort()).toEqual([...ids].sort());
    expect(documents()).toEqual(before);
    expect(repo.getSetting(COPY_PENDING_KEY)).toBe(true);
    expect(await copyIds()).toEqual(['older']);
  });

  it.each([
    ['no', []],
    ['mockup', ['mock-a']],
  ])('a stale next copy is dropped, unread, before %s data is replaced', async (_, ids) => {
    repo = repoWith(...ids);
    mockFs.files.set(SAFETY_URI, textOf('older'));
    mockFs.files.set(NEXT_URI, textOf('stale'));
    repo.setSetting(COPY_PENDING_KEY, true);
    const read = jest.spyOn(File.prototype, 'text');
    expect(await applyBackup(repo, fileOf('other'), now)).toEqual({ savedPrevious: false });
    expect(read.mock.contexts.map((f) => (f as File).uri)).not.toContain(NEXT_URI);
    expect(documents()).toEqual([[SAFETY_URI, textOf('older')]]);
    expect(await copyIds()).toEqual(['older']);
  });

  it('a damaged next copy is dropped', async () => {
    const empty = repoWith();
    mockFs.files.set(SAFETY_URI, textOf('older'));
    mockFs.files.set(NEXT_URI, '{"cut');
    await applyBackup(empty, fileOf('other'), now);
    expect(documents()).toEqual([[SAFETY_URI, textOf('older')]]);
  });

  it('a committed next copy that cannot be read stops the replacement and is kept', async () => {
    mockFs.files.set(NEXT_URI, textOf('next'));
    jest.spyOn(File.prototype, 'text').mockRejectedValueOnce(new Error('I/O'));
    await expect(applyBackup(repo, fileOf('other'), now)).rejects.toThrow('I/O');
    expect(await copyIds()).toEqual(['next']);
    expect(habitIds()).toEqual(['read']);
  });

  it.each([
    ['keeps', false],
    ['deletes', true],
  ])('a failed promotion that %s the main copy is finished next time', async (_, deletesMain) => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const move = spyMove(async (_from, to) => {
      if (deletesMain) mockFs.files.delete(to);
      throw new Error('rename failed');
    });
    expect(await applyBackup(repo, fileOf('other'), now)).toEqual({ savedPrevious: true });
    expect(warn).toHaveBeenCalled();
    expect(habitIds()).toEqual(['other']);
    expect(await copyIds()).toEqual(['read']);

    // While it can't be finished nothing is replaced: a new copy would overwrite this one.
    await expect(applyBackup(repo, fileOf('third'), now)).rejects.toThrow('rename failed');
    expect(habitIds()).toEqual(['other']);
    expect(await copyIds()).toEqual(['read']);

    move.mockRestore();
    await expect(applyBackup(failingReplace(repo), fileOf('third'), now)).rejects.toThrow(
      'replace failed',
    );
    expect(await copyIds()).toEqual(['read']);
    expect(documents()).toHaveLength(1);
  });

  it('a replacement that fails before it writes deletes no copy', async () => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    const locked: Repository = {
      ...repo,
      setSetting: () => {
        throw new Error('locked');
      },
    };
    await expect(applyBackup(locked, fileOf('other'), now)).rejects.toThrow('locked');
    expect(documents()).toEqual([[SAFETY_URI, textOf('older')]]);
  });
});

describe('a kill at any step', () => {
  it.each([
    ['with an older copy', true, undefined],
    ['with no copy', false, undefined],
    ['with an older copy, the new one written twice', true, 'read'],
    ['with no copy, the new one written twice', false, 'read'],
  ])('%s: the older copy until the commit, the new one after', async (_, hasOlder, lateLog) => {
    if (hasOlder) mockFs.files.set(SAFETY_URI, textOf('older'));
    const kills = await killsOf(repo, fileOf('other'), undefined, lateLog);
    const older = hasOlder ? ['older'] : undefined;
    expect(kills.filter((k) => !k.committed && k.pending).length).toBeGreaterThan(2);
    expect(kills.filter((k) => k.committed).length).toBeGreaterThan(3);

    for (const kill of kills) {
      const kept = kill.committed ? ['read'] : older;
      expect(await copyIds(phoneAt(kill))).toEqual(kept);

      // The next replacement fails: the same copy counts.
      const failed = phoneAt(kill);
      await expect(applyBackup(failingReplace(failed), fileOf('third'), now)).rejects.toThrow(
        'replace failed',
      );
      expect(await copyIds(failed)).toEqual(kept);

      // It succeeds: its copy is the only file left.
      const done = phoneAt(kill);
      await applyBackup(done, fileOf('third'), now);
      expect(await copyIds(done)).toEqual(kill.committed ? ['other'] : ['read']);
      expect(documents()).toHaveLength(1);

      // Mixed data is refused only when there is a copy to protect.
      const mixed = phoneAt(kill);
      addHabit(mixed, 'mock-a');
      const attempt = applyBackup(mixed, fileOf('third'), now);
      if (kept) await expect(attempt).rejects.toBeInstanceOf(ProtectedCopyError);
      else expect(await attempt).toEqual({ savedPrevious: true });
      expect(await copyIds(mixed)).toEqual(kept ?? ['read', 'mock-a']);
    }
  });

  it('during Restore previous: the same copy is offered, and restoring it again brings it back', async () => {
    repo = repoWith('first');
    mockFs.files.set(SAFETY_URI, textOf('whole-history'));
    const copy = await previousData(repo);
    const kills = await killsOf(repo, copy!.file, { restoringPrevious: true });

    for (const kill of kills) {
      const phone = phoneAt(kill);
      if (kill.committed) {
        expect(habitIds(phone)).toEqual(['whole-history']);
        expect(await copyIds(phone)).toEqual(['first']);
        continue;
      }
      const again = await previousData(phone);
      expect(again?.file).toEqual(copy!.file);
      await applyBackup(phone, again!.file, now, { restoringPrevious: true });
      expect(habitIds(phone)).toEqual(['whole-history']);
      expect(await copyIds(phone)).toEqual(['first']);
    }
  });

  it('twice in a row', async () => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    const first = await killsOf(repo, fileOf('other'));
    let settled = 0;
    for (const kill of first) {
      const live = kill.ids;
      const kept = kill.committed ? ['read'] : ['older'];
      for (const second of await killsOf(phoneAt(kill), fileOf('third'))) {
        expect(await copyIds(phoneAt(second))).toEqual(second.committed ? live : kept);
        settled += 1;
      }
    }
    expect(settled).toBeGreaterThan(100);
  });

  it.each([
    ['no', []],
    ['mockup', ['mock-a']],
  ])('of a replacement of %s data, which writes no copy, after an earlier kill', async (_, ids) => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    for (const kill of await killsOf(repo, fileOf('other'))) {
      const kept = kill.committed ? ['read'] : ['older'];
      const phone = phoneAt({ ...kill, ids });
      for (const second of await killsOf(phone, fileOf('third'))) {
        expect(await copyIds(phoneAt(second))).toEqual(kept);
      }
    }
  });
});
