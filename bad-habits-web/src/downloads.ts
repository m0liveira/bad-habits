import { APK_ASSET, COUNT_MIN, RELEASES_API } from './config';

const CACHE_KEY = 'bh.downloads';
const CACHE_MS = 10 * 60_000;
const TIMEOUT_MS = 4000;

type CacheStorage = Pick<Storage, 'getItem' | 'setItem'>;

export interface DownloadDeps {
  fetch?: typeof fetch;
  storage?: CacheStorage;
  now?: () => number;
  timeoutMs?: number;
}

export function sumApkDownloads(releases: unknown): number | null {
  if (!Array.isArray(releases)) return null;
  let total = 0;
  for (const release of releases) {
    const assets = (release as { assets?: unknown } | null)?.assets;
    if (!Array.isArray(assets)) continue;
    for (const asset of assets) {
      const { name, download_count: count } = (asset ?? {}) as Record<string, unknown>;
      if (name === APK_ASSET && typeof count === 'number' && Number.isFinite(count)) total += count;
    }
  }
  return total;
}

export function formatDownloads(total: number): string | null {
  return total < COUNT_MIN ? null : `${total.toLocaleString('en-US')} downloads`;
}

function defaultStorage(): CacheStorage | undefined {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
}

function readCache(storage: CacheStorage | undefined, now: number): number | null {
  try {
    const raw = storage?.getItem(CACHE_KEY);
    if (!raw) return null;
    const { total, at } = JSON.parse(raw) as { total?: unknown; at?: unknown };
    if (typeof total !== 'number' || typeof at !== 'number') return null;
    return now - at >= 0 && now - at < CACHE_MS ? total : null;
  } catch {
    return null;
  }
}

function writeCache(storage: CacheStorage | undefined, total: number, at: number): void {
  try {
    storage?.setItem(CACHE_KEY, JSON.stringify({ total, at }));
  } catch {
    // Blocked or full storage: the count still shows, it just isn't cached.
  }
}

async function fetchTotal(doFetch: typeof fetch, timeoutMs: number): Promise<number | null> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(null);
    }, timeoutMs);
  });
  const request = (async () => {
    const response = await doFetch(RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return sumApkDownloads(await response.json());
  })();
  request.catch(() => {});
  try {
    return await Promise.race([request, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export async function loadDownloadCount(deps: DownloadDeps = {}): Promise<string | null> {
  try {
    const storage = 'storage' in deps ? deps.storage : defaultStorage();
    const now = deps.now ?? Date.now;
    const cached = readCache(storage, now());
    if (cached !== null) return formatDownloads(cached);

    const doFetch = deps.fetch ?? globalThis.fetch.bind(globalThis);
    const total = await fetchTotal(doFetch, deps.timeoutMs ?? TIMEOUT_MS);
    if (total === null) return null;
    writeCache(storage, total, now());
    return formatDownloads(total);
  } catch {
    return null;
  }
}

export function showDownloadCount(root: Document, text: string | null): void {
  if (text === null) return;
  for (const el of root.querySelectorAll<HTMLElement>('[data-download-count]')) {
    el.textContent = text;
    el.removeAttribute('hidden');
  }
}
