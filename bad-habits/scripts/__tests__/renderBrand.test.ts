import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

const script = join(__dirname, '..', 'renderBrand.mjs');

interface Png {
  width: number;
  height: number;
  /** Straight RGBA, row by row. */
  rgba: Buffer;
}

/** Reads an 8-bit RGBA PNG (what resvg writes). */
function readPng(file: Buffer): Png {
  expect(file.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  let pos = 8;
  let width = 0;
  let height = 0;
  const idat: Buffer[] = [];
  while (pos < file.length) {
    const length = file.readUInt32BE(pos);
    const type = file.toString('ascii', pos + 4, pos + 8);
    const data = file.subarray(pos + 8, pos + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      expect([data[8], data[9]]).toEqual([8, 6]);
    } else if (type === 'IDAT') idat.push(data);
    // No time stamp or text metadata, so the bytes only depend on the drawing.
    expect(['tIME', 'tEXt', 'iTXt', 'zTXt']).not.toContain(type);
    pos += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  const rgba = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? rgba[y * stride + x - 4] : 0;
      const b = y > 0 ? rgba[(y - 1) * stride + x] : 0;
      const c = x >= 4 && y > 0 ? rgba[(y - 1) * stride + x - 4] : 0;
      let v = line[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += Math.floor((a + b) / 2);
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      rgba[y * stride + x] = v & 0xff;
    }
  }
  return { width, height, rgba };
}

const pixel = (png: Png, x: number, y: number) => {
  const i = (y * png.width + x) * 4;
  return [...png.rgba.subarray(i, i + 4)];
};

const sizes: Record<string, number> = {
  'icon.png': 1024,
  'android-icon-foreground.png': 432,
  'android-icon-background.png': 432,
  'android-icon-monochrome.png': 432,
  'splash-icon.png': 768,
  'splash-icon-dark.png': 768,
  'favicon.png': 48,
};
const svgs = [
  'logo.svg',
  'logo-foreground.svg',
  'logo-monochrome.svg',
  'splash.svg',
  'splash-dark.svg',
];

describe('renderBrand script', () => {
  let first: string;
  let second: string;

  beforeAll(() => {
    first = mkdtempSync(join(tmpdir(), 'brand-a-'));
    second = mkdtempSync(join(tmpdir(), 'brand-b-'));
    execFileSync(process.execPath, [script, '--out', first]);
    execFileSync(process.execPath, [script, '--out', second]);
  }, 60_000);

  afterAll(() => {
    rmSync(first, { recursive: true, force: true });
    rmSync(second, { recursive: true, force: true });
  });

  it('writes every SVG and PNG, at their sizes', () => {
    expect(readdirSync(first).sort()).toEqual([...svgs, ...Object.keys(sizes)].sort());
    for (const [name, size] of Object.entries(sizes)) {
      const png = readPng(readFileSync(join(first, name)));
      expect([name, png.width, png.height]).toEqual([name, size, size]);
    }
  });

  it('gives the same bytes on a second run', () => {
    for (const name of readdirSync(first)) {
      expect([name, readFileSync(join(second, name))]).toEqual([
        name,
        readFileSync(join(first, name)),
      ]);
    }
  });

  it('draws the monochrome icon in one colour on transparent, eyes cut out', () => {
    const png = readPng(readFileSync(join(first, 'android-icon-monochrome.png')));
    const colours = new Set<string>();
    let transparent = 0;
    for (let i = 0; i < png.rgba.length; i += 4) {
      if (png.rgba[i + 3] === 0) transparent++;
      else colours.add(png.rgba.subarray(i, i + 3).toString('hex'));
    }
    expect(colours.size).toBe(1);
    expect(transparent).toBeGreaterThan(0);
    // 4 px per unit: the left eye's centre (47, 50) is a hole, the leaf beside it is solid.
    expect(pixel(png, 47 * 4, 50 * 4)[3]).toBe(0);
    expect(pixel(png, 40 * 4, 50 * 4)[3]).toBe(255);
    // The ground runs to the bottom corners.
    expect(pixel(png, 0, 431)[3]).toBe(255);
  });

  it('keeps the adaptive foreground transparent behind the sprout and the background solid paper', () => {
    const fg = readPng(readFileSync(join(first, 'android-icon-foreground.png')));
    expect(pixel(fg, 4, 4)[3]).toBe(0);
    expect(pixel(fg, 0, 431)[3]).toBe(255);
    const bg = readPng(readFileSync(join(first, 'android-icon-background.png')));
    expect(pixel(bg, 216, 216)).toEqual([0xf6, 0xf1, 0xe7, 255]);
    expect(pixel(bg, 0, 0)).toEqual([0xf6, 0xf1, 0xe7, 255]);
  });

  it('clips the splash images to a circle that fills the square', () => {
    for (const [name, bg] of [
      ['splash-icon.png', [0xf6, 0xf1, 0xe7, 255]],
      ['splash-icon-dark.png', [0x19, 0x18, 0x15, 255]],
    ] as const) {
      const png = readPng(readFileSync(join(first, name)));
      expect(pixel(png, 0, 0)[3]).toBe(0);
      expect(pixel(png, 767, 767)[3]).toBe(0);
      // Just inside the top of the circle: the paper of that scheme.
      expect(pixel(png, 384, 8)).toEqual([...bg]);
      // Just inside the bottom: the ground, opaque.
      expect(pixel(png, 384, 760)[3]).toBe(255);
    }
  });
});
