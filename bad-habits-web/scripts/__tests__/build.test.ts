import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';

const outDir = mkdtempSync(join(tmpdir(), 'bh-web-'));
afterAll(() => rmSync(outDir, { recursive: true, force: true }));

describe('build output', () => {
  it('serves every local asset from /bad-habits/', async () => {
    await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
    const html = readFileSync(join(outDir, 'index.html'), 'utf8');
    const urls = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)]
      .map((m) => m[1])
      .filter((u) => !/^(https?:|mailto:|#|data:)/.test(u));
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) expect(url.startsWith('/bad-habits/')).toBe(true);
  }, 30_000);
});
