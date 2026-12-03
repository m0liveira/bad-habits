// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Window } from 'happy-dom';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LINKS, SITE_URL } from '../config';
import { SCREEN_SIZE } from '../screens';
import { checkLinks, insertSprout } from '../sections';

const outDir = mkdtempSync(join(tmpdir(), 'bh-page-'));
afterAll(() => rmSync(outDir, { recursive: true, force: true }));

let doc: Document;

beforeAll(async () => {
  await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
  const html = readFileSync(join(outDir, 'index.html'), 'utf8');
  const win = new Window();
  win.document.write(html);
  doc = win.document as unknown as Document;
}, 60_000);

const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('the static page', () => {
  it('has one h1 and the section headings in order', () => {
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    const h2 = [...doc.querySelectorAll('h2')].map(text);
    expect(h2.slice(0, 5)).toEqual([
      'Start small',
      'Never miss twice',
      'Keep your why in view',
      "Level up when you're ready",
      'Yours, offline',
    ]);
    expect(h2).toHaveLength(8);
    const order = [doc.querySelector('h1'), ...[...doc.querySelectorAll('h2')]] as Element[];
    const ids = ['#scene-sprout', '#scene-stairs', '#scene-phones', '#built', '#download'];
    const positions = ids.map((id) => {
      const section = doc.querySelector(id)!;
      return order.findIndex((h) => section.contains(h));
    });
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect(text(doc.querySelector('#built h2')!)).toBe('Built with care');
  });

  it('has the scene contract for the film', () => {
    const stage = doc.querySelector('#stage')!;
    for (const id of ['#scene-sprout', '#scene-stairs', '#scene-phones', '#chapters']) {
      expect(stage.querySelector(id), id).not.toBeNull();
    }
    expect(doc.querySelector('#stage ~ #built')).not.toBeNull();
    expect(doc.querySelector('#stage ~ #download')).not.toBeNull();
    expect(doc.querySelector('#scene-sprout .hill-back')).not.toBeNull();
    expect(doc.querySelector('#scene-sprout .hill-mid')).not.toBeNull();
    expect(doc.querySelectorAll('#chapters .chapter')).toHaveLength(3);
    expect(doc.querySelector('#chapters')!.getAttribute('aria-hidden')).toBe('true');
    for (let step = 1; step <= 5; step++) {
      expect(doc.querySelector(`.stair[data-step="${step}"]`)).not.toBeNull();
      expect(doc.querySelector(`.idea[data-step="${step}"]`)).not.toBeNull();
    }
    expect(doc.querySelector('.stair-dot')).not.toBeNull();
    for (const depth of ['near', 'mid', 'far']) {
      expect(doc.querySelector(`.phone[data-depth="${depth}"] img`), depth).not.toBeNull();
    }
  });

  it('links every APK to the latest release with the same words', () => {
    const apk = [...doc.querySelectorAll('a[href*="bad-habits.apk"]')];
    expect(apk.length).toBeGreaterThanOrEqual(2);
    for (const a of apk) {
      expect(a.getAttribute('href')).toBe(LINKS.download);
      expect(text(a)).toBe('Download for Android');
    }
    expect(doc.querySelector(`#download a[href="${LINKS.releases}"]`)).not.toBeNull();
  });

  it('links the repository from the hero and the footer', () => {
    for (const where of ['#scene-sprout', 'footer']) {
      const a = doc.querySelector(`${where} a[href="${LINKS.repo}"]`);
      expect(a, where).not.toBeNull();
      expect(text(a!)).toBe('View on GitHub');
    }
  });

  it('says Android only and shows the license', () => {
    const download = text(doc.querySelector('#download')!);
    expect(download).toContain('Android only for now');
    expect(text(doc.querySelector('body > footer')!)).toContain('MIT');
  });

  it('gives every image alt, size and lazy loading', () => {
    const imgs = [...doc.querySelectorAll('img')];
    expect(imgs.length).toBeGreaterThanOrEqual(5);
    for (const img of imgs) {
      expect(img.getAttribute('alt')?.trim()).toBeTruthy();
      expect(img.getAttribute('width')).toBe(String(SCREEN_SIZE.width));
      expect(img.getAttribute('height')).toBe(String(SCREEN_SIZE.height));
      expect(img.getAttribute('loading')).toBe('lazy');
    }
  });

  it('is light only, with a plain title', () => {
    expect(doc.title).toBe('Bad Habits');
    expect(doc.querySelector('meta[property="og:title"]')!.getAttribute('content')).toBe(
      'Bad Habits: small steps, lasting change',
    );
    const theme = doc.querySelectorAll('meta[name="theme-color"]');
    expect(theme).toHaveLength(1);
    expect(theme[0].getAttribute('content')).toBe('#F6F1E7');
    expect(doc.querySelector('meta[name="color-scheme"]')!.getAttribute('content')).toBe('light');
    expect(doc.querySelectorAll('[media*="prefers-color-scheme"]')).toHaveLength(0);
  });

  it('has the head the share cards and search need', () => {
    expect(doc.querySelector('meta[property="og:image"]')!.getAttribute('content')).toBe(
      `${SITE_URL}og.png`,
    );
    expect(doc.querySelector('link[rel="canonical"]')!.getAttribute('href')).toBe(SITE_URL);
    expect(doc.querySelector('meta[name="description"]')!.getAttribute('content')).toBeTruthy();
  });

  it('shows the sprout without running scripts', () => {
    expect(doc.querySelector('#scene-sprout #sprout-leafLeft')).not.toBeNull();
    expect(doc.querySelectorAll('#sprout-ground')).toHaveLength(1);
    expect(doc.querySelector('.sprout #sprout-ground')).toBeNull();
    expect(doc.querySelector('svg#sprout-ground')).not.toBeNull();
  });
});

describe('sections', () => {
  it('reports links that drift from the config', () => {
    expect(checkLinks(doc)).toEqual([]);
    const win = new Window();
    win.document.write('<a data-link="download" href="https://example.com/x.apk">x</a>');
    expect(checkLinks(win.document as unknown as Document)).toHaveLength(1);
  });

  it('inserts the sprout once', () => {
    const win = new Window();
    win.document.write('<div data-sprout></div>');
    const d = win.document as unknown as Document;
    insertSprout(d);
    insertSprout(d);
    expect(d.querySelectorAll('#sprout-stem')).toHaveLength(1);
  });
});
