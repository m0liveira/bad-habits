// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import {
  formatDownloads,
  loadDownloadCount,
  showDownloadCount,
  sumApkDownloads,
} from '../downloads';

const RELEASES = [
  {
    assets: [
      { name: 'bad-habits.apk', download_count: 60 },
      { name: 'other.zip', download_count: 999 },
    ],
  },
  { assets: [{ name: 'bad-habits.apk', download_count: 40 }] },
];

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

const ok = (body: unknown) =>
  vi.fn(async () => ({ ok: true, json: async () => body }) as unknown as Response);

describe('sumApkDownloads', () => {
  it('sums only the apk asset across releases', () => {
    expect(sumApkDownloads(RELEASES)).toBe(100);
  });
  it('returns null for a non-array body', () => {
    expect(sumApkDownloads({ message: 'API rate limit exceeded' })).toBeNull();
  });
  it('ignores malformed entries', () => {
    expect(sumApkDownloads([{}, { assets: null }])).toBe(0);
    expect(sumApkDownloads([null, 3, { assets: [null, { name: 'bad-habits.apk' }] }])).toBe(0);
  });
});

describe('formatDownloads', () => {
  it('hides below the threshold and formats at or above it', () => {
    expect(formatDownloads(99)).toBeNull();
    expect(formatDownloads(100)).toBe('100 downloads');
    expect(formatDownloads(1234)).toBe('1,234 downloads');
  });
});

describe('loadDownloadCount', () => {
  it('fetches, formats and caches', async () => {
    const fetch = ok(RELEASES);
    const storage = memoryStorage();
    const text = await loadDownloadCount({ fetch, storage, now: () => 1000 });
    expect(text).toBe('100 downloads');
    expect(fetch).toHaveBeenCalledOnce();
    expect(JSON.parse(storage.data.get('bh.downloads')!)).toEqual({ total: 100, at: 1000 });
  });

  it('sends the GitHub accept header', async () => {
    const fetch = ok(RELEASES);
    await loadDownloadCount({ fetch, storage: memoryStorage() });
    const init = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(init[0]).toContain('api.github.com');
    expect(init[1].headers).toEqual({ Accept: 'application/vnd.github+json' });
  });

  it('uses a fresh cache without fetching', async () => {
    const fetch = ok(RELEASES);
    const storage = memoryStorage({ 'bh.downloads': JSON.stringify({ total: 250, at: 0 }) });
    const text = await loadDownloadCount({ fetch, storage, now: () => 9 * 60_000 });
    expect(text).toBe('250 downloads');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('refetches a stale cache', async () => {
    const fetch = ok(RELEASES);
    const storage = memoryStorage({ 'bh.downloads': JSON.stringify({ total: 250, at: 0 }) });
    const text = await loadDownloadCount({ fetch, storage, now: () => 11 * 60_000 });
    expect(text).toBe('100 downloads');
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('returns null on a 403 and does not cache it', async () => {
    const fetch = vi.fn(async () => ({ ok: false, status: 403, json: async () => [] }) as Response);
    const storage = memoryStorage();
    expect(await loadDownloadCount({ fetch, storage })).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it('returns null for a non-array body', async () => {
    expect(
      await loadDownloadCount({ fetch: ok({ message: 'nope' }), storage: memoryStorage() }),
    ).toBeNull();
  });

  it('returns null when fetch rejects', async () => {
    const fetch = vi.fn(async () => {
      throw new Error('offline');
    });
    expect(await loadDownloadCount({ fetch, storage: memoryStorage() })).toBeNull();
  });

  it('returns null when fetch never resolves', async () => {
    const fetch = vi.fn(() => new Promise<Response>(() => {}));
    expect(await loadDownloadCount({ fetch, storage: memoryStorage(), timeoutMs: 10 })).toBeNull();
  });

  it('still answers when the storage throws', async () => {
    const storage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(await loadDownloadCount({ fetch: ok(RELEASES), storage })).toBe('100 downloads');
  });

  it('ignores a corrupt cache', async () => {
    const storage = memoryStorage({ 'bh.downloads': 'not json' });
    expect(await loadDownloadCount({ fetch: ok(RELEASES), storage })).toBe('100 downloads');
  });

  it('hides a count under the threshold', async () => {
    const fetch = ok([{ assets: [{ name: 'bad-habits.apk', download_count: 99 }] }]);
    expect(await loadDownloadCount({ fetch, storage: memoryStorage() })).toBeNull();
  });
});

describe('showDownloadCount', () => {
  function page() {
    document.body.innerHTML =
      '<span data-download-count hidden></span><span data-download-count hidden></span>';
    return [...document.querySelectorAll<HTMLElement>('[data-download-count]')];
  }

  it('fills and unhides every placeholder', () => {
    const spans = page();
    showDownloadCount(document, '1,234 downloads');
    for (const s of spans) {
      expect(s.textContent).toBe('1,234 downloads');
      expect(s.hasAttribute('hidden')).toBe(false);
    }
  });

  it('does nothing for null', () => {
    const spans = page();
    showDownloadCount(document, null);
    for (const s of spans) {
      expect(s.textContent).toBe('');
      expect(s.hasAttribute('hidden')).toBe(true);
    }
  });
});
