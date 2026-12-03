// @vitest-environment node
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Window } from 'happy-dom';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SPROUT_MARK_SVG } from '../art/sproutBody';
import { LINKS, SITE_URL } from '../config';
import { SCREEN_SIZE } from '../screens';
import { checkLinks, insertSprout } from '../sections';

const outDir = mkdtempSync(join(tmpdir(), 'bh-page-'));
afterAll(() => rmSync(outDir, { recursive: true, force: true }));

let doc: Document;
let css: string;

beforeAll(async () => {
  await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
  const html = readFileSync(join(outDir, 'index.html'), 'utf8');
  const win = new Window();
  win.document.write(html);
  doc = win.document as unknown as Document;
  const assets = join(outDir, 'assets');
  css = readdirSync(assets)
    .filter((f) => f.endsWith('.css'))
    .map((f) => readFileSync(join(assets, f), 'utf8'))
    .join('\n');
}, 60_000);

const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
const all = (selector: string) => [...doc.querySelectorAll(selector)];

describe('the product page', () => {
  it('has one h1 with the headline', () => {
    expect(all('h1')).toHaveLength(1);
    expect(text(doc.querySelector('h1')!)).toBe('Small steps. Lasting change.');
    expect(doc.querySelector('#hero h1')).not.toBeNull();
  });

  it('has the sections in order, each with a heading or a label', () => {
    const ids = all('main > section').map((s) => s.id);
    expect(ids).toEqual(['hero', 'features', 'how', 'faq', 'download']);
    for (const id of ids) {
      const section = doc.getElementById(id)!;
      const named = section.querySelector('h1, h2') ?? section.getAttribute('aria-label');
      expect(named, id).toBeTruthy();
    }
  });

  it('has a sticky top bar with the in-page links and GitHub', () => {
    const bar = doc.querySelector('header.topbar')!;
    expect(bar).not.toBeNull();
    const hrefs = [...bar.querySelectorAll('nav a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['#how', '#features', '#faq', LINKS.repo]));
    for (const href of ['#how', '#features', '#faq']) {
      expect(doc.getElementById(href.slice(1)), href).not.toBeNull();
    }
    expect(css).toContain('scroll-margin-top');
  });

  it('takes every font size from a variable, never a raw number', () => {
    expect(css).toMatch(/font-size:\s*var\(/);
    expect(css.match(/font-size:\s*[\d.]/g)).toBeNull();
  });

  it('links every Download button straight to the APK', () => {
    const downloads = all('a').filter((a) =>
      ['Download', 'Download for Android'].includes(text(a)),
    );
    expect(downloads.length).toBeGreaterThanOrEqual(3);
    for (const a of downloads) expect(a.getAttribute('href')).toBe(LINKS.download);
    for (const where of ['header.topbar', '#hero', '#download']) {
      expect(doc.querySelector(`${where} a[href="${LINKS.download}"]`), where).not.toBeNull();
    }
    for (const a of all('a[href*="bad-habits.apk"]')) {
      expect(a.getAttribute('href')).toBe(LINKS.download);
    }
    expect(text(doc.querySelector(`#hero a[href="${LINKS.repo}"]`)!)).toBe('View on GitHub');
  });

  it('shows the hero phones and the five feature bands with their screenshots', () => {
    const hero = all('#hero .hero-phones .phone');
    expect(hero.map((p) => p.getAttribute('data-pos'))).toEqual(['left', 'center', 'right']);
    const heroShots = ['detail', 'today-light', 'finish'];
    hero.forEach((phone, i) => {
      expect(phone.querySelector('picture > img')!.getAttribute('src')).toContain(heroShots[i]);
    });
    expect(doc.querySelector('#hero .hero-copy h1')).not.toBeNull();

    const bands = all('#features .band');
    expect(bands.map((b) => b.getAttribute('data-feature'))).toEqual([
      'levels',
      'today',
      'why',
      'level-up',
      'year',
    ]);
    const shots = ['finish', 'today-light', 'detail', 'level-up', 'recap-1'];
    bands.forEach((band, i) => {
      expect(band.querySelector('.band-media + .band-copy'), shots[i]).not.toBeNull();
      expect(band.querySelector('.band-copy h2'), shots[i]).not.toBeNull();
      const img = band.querySelector('.band-media .phone > picture > img')!;
      expect(img.getAttribute('src')).toContain(shots[i]);
    });
    expect(text(bands[0].querySelector('h2')!)).toBe(
      "You don't need willpower. You need a smaller first step.",
    );
  });

  it('has the cards, the steps and the questions', () => {
    expect(all('#features .cards > .card')).toHaveLength(5);
    expect(all('#how .steps > .step')).toHaveLength(3);
    const questions = all('#faq details');
    expect(questions).toHaveLength(5);
    for (const d of questions) expect(d.querySelector(':scope > summary')).not.toBeNull();
    expect(questions.map((d) => text(d.querySelector('summary')!))).toEqual([
      'Is it free?',
      'Do I need an account?',
      'Is there an iPhone version?',
      'Where is my data?',
      'How do I install an APK?',
    ]);
    expect(all('#faq details:last-of-type ol > li')).toHaveLength(3);
  });

  it('gives the same install steps in the FAQ and the closing band', () => {
    const steps = (selector: string) => all(`${selector} .install-steps > li`).map(text);
    const faq = steps('#faq');
    expect(faq).toHaveLength(3);
    expect(steps('#download')).toEqual(faq);
  });

  it('keeps the download count empty and hidden until the script fills it', () => {
    const counts = all('[data-download-count]');
    expect(counts).toHaveLength(2);
    expect(doc.querySelector('#hero [data-download-count]')).not.toBeNull();
    expect(doc.querySelector('#download [data-download-count]')).not.toBeNull();
    for (const el of counts) {
      expect(el.hasAttribute('hidden')).toBe(true);
      expect(el.textContent).toBe('');
    }
    expect(text(doc.querySelector('#hero')!)).toContain('Free · Android · No account');
  });

  it('keeps the engineering in the footer and invents no numbers', () => {
    expect(text(doc.body)).not.toContain('2,600');
    expect(all('h2').map(text)).not.toContain('Built with care');
    const footer = doc.querySelector('footer.site-footer')!;
    const readme = [...footer.querySelectorAll('a')].find((a) => text(a) === 'Built in the open');
    expect(readme?.getAttribute('href')).toBe(LINKS.readme);
    const release = [...footer.querySelectorAll('a')].find((a) => text(a) === 'Latest release');
    expect(release?.getAttribute('href')).toBe(LINKS.releases);
    expect(footer.querySelector(`a[href="${LINKS.repo}"]`)).not.toBeNull();
    expect(readme?.getAttribute('data-link')).toBe('readme');
    const license = [...footer.querySelectorAll('a')].find((a) => text(a) === 'MIT license');
    expect(license?.getAttribute('href')).toBe(LINKS.license);
    expect(license?.getAttribute('data-link')).toBe('license');
    expect(text(footer)).toContain('MIT');
  });

  it('sizes every image, loads the hero first and the rest lazily', () => {
    const imgs = all('img');
    expect(imgs).toHaveLength(8);
    for (const img of imgs) {
      expect(img.getAttribute('alt')?.trim()).toBeTruthy();
      expect(img.getAttribute('width')).toBe(String(SCREEN_SIZE.width));
      expect(img.getAttribute('height')).toBe(String(SCREEN_SIZE.height));
      const inHero = img.closest('#hero') !== null;
      expect(img.getAttribute('loading'), img.getAttribute('src')!).toBe(inHero ? 'eager' : 'lazy');
    }
    expect(
      doc.querySelector('#hero .phone[data-pos="center"] img')!.getAttribute('fetchpriority'),
    ).toBe('high');
    for (const img of imgs) {
      for (const src of [img.getAttribute('src'), img.getAttribute('srcset')]) {
        expect(src).toMatch(/^\/bad-habits\/screens\//);
      }
    }
  });

  it('hides every decorative drawing from screen readers', () => {
    const svgs = all('svg');
    expect(svgs.length).toBeGreaterThanOrEqual(7);
    for (const svg of svgs) expect(svg.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('preloads the headline font', () => {
    const preload = doc.querySelector('link[rel="preload"][as="font"]')!;
    expect(preload).not.toBeNull();
    expect(preload.getAttribute('href')).toMatch(
      /^\/bad-habits\/.*lora-latin-600-normal.*\.woff2$/,
    );
    expect(preload.getAttribute('type')).toBe('font/woff2');
    expect(preload.hasAttribute('crossorigin')).toBe(true);
    expect(css).toContain(preload.getAttribute('href')!.split('/').pop()!);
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
    expect(css).not.toContain('prefers-color-scheme');
  });

  it('has the head the share cards and search need', () => {
    expect(doc.querySelector('meta[property="og:image"]')!.getAttribute('content')).toBe(
      `${SITE_URL}og.png`,
    );
    expect(doc.querySelector('link[rel="canonical"]')!.getAttribute('href')).toBe(SITE_URL);
    expect(doc.querySelector('meta[name="description"]')!.getAttribute('content')).toBeTruthy();
  });

  it('shows the sprout in the top bar and the footer without running scripts', () => {
    for (const where of ['header.topbar', 'footer.site-footer']) {
      expect(doc.querySelector(`${where} [data-sprout] svg path`), where).not.toBeNull();
    }
  });
});

describe('sections', () => {
  it('reports links that drift from the config', () => {
    expect(checkLinks(doc)).toEqual([]);
    const win = new Window();
    win.document.write('<a data-link="download" href="https://example.com/x.apk">x</a>');
    expect(checkLinks(win.document as unknown as Document)).toHaveLength(1);
  });

  it('fills each empty sprout holder once', () => {
    const win = new Window();
    win.document.write('<div data-sprout></div><div data-sprout></div>');
    const d = win.document as unknown as Document;
    insertSprout(d);
    insertSprout(d);
    expect(d.querySelectorAll('svg')).toHaveLength(2);
    expect(d.querySelectorAll('[data-sprout] > svg')).toHaveLength(2);
  });

  it('draws the mark without ids, ground or a label', () => {
    expect(SPROUT_MARK_SVG).not.toMatch(/ id="/);
    expect(SPROUT_MARK_SVG).not.toContain('var(--color-miss)');
    expect(SPROUT_MARK_SVG).toContain('aria-hidden="true"');
    expect(SPROUT_MARK_SVG).not.toContain('aria-label');
    expect(SPROUT_MARK_SVG).toContain('viewBox="31 28 46 66"');
  });
});
