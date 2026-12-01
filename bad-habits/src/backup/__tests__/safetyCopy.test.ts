/** @jest-environment node */
import { File } from 'expo-file-system';
import { createRepository, type Repository } from '@/data/repository';
import { initI18n } from '@/i18n';
import { makeHabit, makeRevision } from '../../../test/factories';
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
const OLD_URI = `${SAFETY_URI}.old`;
const TMP_URI = `${SAFETY_URI}.tmp`;

function addHabit(to: Repository, id: string): void {
  to.createHabit(makeHabit({ id, name: id }), makeRevision({ id: `rev-${id}`, habitId: id }), null);
}

function repoWith(id: string): Repository {
  const r = createRepository(createTestDb());
  addHabit(r, id);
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

const habitIds = (): string[] => repo.loadAll().map((b) => b.habit.id);
const copyIds = async (): Promise<string[] | undefined> =>
  (await previousData())?.file.data.habits.map((h) => h.id);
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
    expect(await previousData()).toBeNull();
  });

  it.each([
    ['missing', null],
    ['damaged', 'not json'],
  ])('the set-aside copy is read and protected when the main one is %s', async (_, main) => {
    addHabit(repo, 'mock-a');
    if (main) mockFs.files.set(SAFETY_URI, main);
    mockFs.files.set(OLD_URI, textOf('older'));
    expect(await copyIds()).toEqual(['older']);
    await expect(applyBackup(repo, fileOf('other'), now)).rejects.toBeInstanceOf(
      ProtectedCopyError,
    );
    expect(await copyIds()).toEqual(['older']);
  });

  it('a stale set-aside copy never wins over a good one', async () => {
    mockFs.files.set(SAFETY_URI, textOf('good'));
    mockFs.files.set(OLD_URI, textOf('stale'));
    expect(await copyIds()).toEqual(['good']);
    await expect(applyBackup(failingReplace(repo), fileOf('other'), now)).rejects.toThrow(
      'replace failed',
    );
    expect(await copyIds()).toEqual(['good']);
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
});

describe('the older copy until the replace is done', () => {
  it('restoring the copy with a failing replace leaves it as it was', async () => {
    await applyBackup(repo, emptyBackup(now), now);
    addHabit(repo, 'first');
    const before = documents();
    const copy = await previousData();
    const opts = { restoringPrevious: true };

    await expect(applyBackup(failingReplace(repo), copy!.file, now, opts)).rejects.toThrow(
      'replace failed',
    );

    expect(documents()).toEqual(before);
    expect(habitIds()).toEqual(['first']);
    // Trying again works, and only then is the older copy gone.
    await applyBackup(repo, copy!.file, now, opts);
    expect(habitIds()).toEqual(['read']);
    expect(await copyIds()).toEqual(['first']);
    expect(documents()).toHaveLength(1);
  });

  it('a failing replace with no copy before leaves none, so mixed data can be tried again', async () => {
    addHabit(repo, 'mock-a');
    await expect(applyBackup(failingReplace(repo), fileOf('other'), now)).rejects.toThrow(
      'replace failed',
    );
    expect(documents()).toEqual([]);
    expect(await applyBackup(repo, fileOf('other'), now)).toEqual({ savedPrevious: true });
  });

  it('a move that deletes its destination and then fails leaves the copy as it was', async () => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    const before = documents();
    spyMove(async (from, to, move) => {
      if (!from.endsWith('.tmp')) return move();
      mockFs.files.delete(to);
      throw new Error('rename failed');
    });

    await expect(applyBackup(repo, fileOf('other'), now)).rejects.toThrow('rename failed');

    expect(documents()).toEqual(before);
    expect(habitIds()).toEqual(['read']);
  });

  it('a failing set-aside leaves the copy as it was', async () => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    const before = documents();
    spyMove(async () => {
      throw new Error('rename failed');
    });
    await expect(applyBackup(repo, fileOf('other'), now)).rejects.toThrow('rename failed');
    expect(documents()).toEqual(before);
  });

  it('a failed put-back keeps the first error, and the next replacement puts it back', async () => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    const spy = spyMove(async (from, _to, move) => {
      if (from === OLD_URI) throw new Error('put-back failed');
      return move();
    });
    await expect(applyBackup(failingReplace(repo), fileOf('other'), now)).rejects.toThrow(
      'replace failed',
    );
    spy.mockRestore();
    // Until then the main copy is what the phone holds and the older one waits beside it.
    expect(mockFs.files.get(OLD_URI)).toBe(textOf('older'));

    await expect(applyBackup(failingReplace(repo), fileOf('other'), now)).rejects.toThrow(
      'replace failed',
    );
    expect(documents()).toEqual([[SAFETY_URI, textOf('older')]]);
  });

  it("a failed clean-up doesn't fail the replacement, and the next one cleans up", async () => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    const spy = jest.spyOn(File.prototype, 'delete').mockImplementation(() => {
      throw new Error('delete failed');
    });
    expect(await applyBackup(repo, fileOf('other'), now)).toEqual({ savedPrevious: true });
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
    expect(habitIds()).toEqual(['other']);
    expect(await copyIds()).toEqual(['read']);

    await applyBackup(repo, fileOf('third'), now);
    expect(documents()).toHaveLength(1);
    expect(await copyIds()).toEqual(['other']);
  });

  it('a replacement that fails before it touches the copies deletes none of them', async () => {
    // Killed just after the mark was set: the main copy is the only one.
    mockFs.files.set(SAFETY_URI, textOf('older'));
    repo.setSetting(COPY_PENDING_KEY, true);
    const locked: Repository = {
      ...repo,
      setSetting: () => {
        throw new Error('locked');
      },
    };
    await expect(applyBackup(locked, fileOf('other'), now)).rejects.toThrow('locked');
    expect(documents()).toEqual([[SAFETY_URI, textOf('older')]]);
  });

  it('a damaged copy is not put back over a whole one, and a failure leaves none to protect', async () => {
    addHabit(repo, 'mock-a');
    mockFs.files.set(SAFETY_URI, 'not json');
    await expect(applyBackup(failingReplace(repo), fileOf('other'), now)).rejects.toThrow(
      'replace failed',
    );
    expect(await applyBackup(repo, fileOf('other'), now)).toEqual({ savedPrevious: true });
  });

  it('leftovers are cleaned by the next success, also one that saves no copy', async () => {
    const empty = createRepository(createTestDb());
    mockFs.files.set(SAFETY_URI, textOf('older'));
    mockFs.files.set(OLD_URI, 'not json');
    mockFs.files.set(TMP_URI, '{"cut');
    await applyBackup(empty, fileOf('other'), now);
    expect(documents()).toEqual([[SAFETY_URI, textOf('older')]]);
  });

  it('killed before the replace: the main copy is read, the next replacement puts the older back', async () => {
    mockFs.files.set(SAFETY_URI, textOf('read'));
    mockFs.files.set(OLD_URI, textOf('older'));
    repo.setSetting(COPY_PENDING_KEY, true);
    expect(await copyIds()).toEqual(['read']);

    await expect(applyBackup(failingReplace(repo), fileOf('other'), now)).rejects.toThrow(
      'replace failed',
    );

    expect(documents()).toEqual([[SAFETY_URI, textOf('older')]]);
  });

  it('a kill at any step leaves the right copy', async () => {
    mockFs.files.set(SAFETY_URI, textOf('older'));
    const kills: { files: [string, string][]; replaced: boolean; pending: boolean }[] = [];
    let replaced = false;
    const kill = (): void => {
      const pending = repo.getSetting(COPY_PENDING_KEY) === true;
      kills.push({ files: [...mockFs.files], replaced, pending });
    };
    const watched: Repository = {
      ...repo,
      setSetting(key, value) {
        kill();
        repo.setSetting(key, value);
        kill();
      },
      replaceAll(data) {
        kill();
        repo.replaceAll(data);
        replaced = true;
        kill();
      },
    };
    // A move deletes its destination before it renames; a write fills the file bit by bit.
    spyMove(async (_from, to, move) => {
      kill();
      mockFs.files.delete(to);
      kill();
      await move();
      kill();
    });
    jest.spyOn(File.prototype, 'write').mockImplementation(async function (
      this: File,
      ...args: unknown[]
    ) {
      mockFs.files.set(this.uri, '{"cut');
      kill();
      mockFs.files.set(this.uri, args[0] as string);
      kill();
    } as typeof File.prototype.write);

    await applyBackup(watched, fileOf('other'), now);
    kill();
    jest.restoreAllMocks();

    expect(kills.filter((k) => !k.replaced).length).toBeGreaterThan(8);
    expect(kills.filter((k) => k.replaced).length).toBeGreaterThan(1);
    for (const at of kills) {
      const phone = (): Repository => {
        mockFs.files.clear();
        for (const [uri, content] of at.files) mockFs.files.set(uri, content);
        const r = repoWith(at.replaced ? 'other' : 'read');
        if (at.pending) r.setSetting(COPY_PENDING_KEY, true);
        return r;
      };
      const kept = at.replaced ? 'read' : 'older';

      phone();
      expect(at.replaced ? [['read']] : [['older'], ['read']]).toContainEqual(await copyIds());

      // The next replacement fails: what was kept before it is kept again.
      await expect(applyBackup(failingReplace(phone()), fileOf('third'), now)).rejects.toThrow(
        'replace failed',
      );
      expect(await copyIds()).toEqual([kept]);

      // It succeeds: its copy is the only file left.
      await applyBackup(phone(), fileOf('third'), now);
      expect(await copyIds()).toEqual([at.replaced ? 'other' : 'read']);
      expect(documents()).toHaveLength(1);

      // Mixed data never takes the place of the copy.
      const mixed = phone();
      addHabit(mixed, 'mock-a');
      await expect(applyBackup(mixed, fileOf('third'), now)).rejects.toBeInstanceOf(
        ProtectedCopyError,
      );
      expect(await copyIds()).toEqual([kept]);
    }
  });
});
