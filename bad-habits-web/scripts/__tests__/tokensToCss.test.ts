import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tokensToCss, type Tokens } from '../tokensToCss';

const tokens = JSON.parse(
  readFileSync('../design-system/bad-habits/tokens.json', 'utf8'),
) as Tokens;
const css = tokensToCss(tokens);

describe('tokensToCss', () => {
  it('writes light colours in :root', () => {
    expect(css).toContain(':root {');
    expect(css).toContain('--color-bg: #F6F1E7;');
    expect(css).toContain('--color-primary: #3F6B4C;');
  });

  it('is light only', () => {
    expect(css).not.toContain('prefers-color-scheme');
    expect(css).not.toContain('#191815');
  });

  it('writes space, radius, easing and type variables', () => {
    expect(css).toContain('--space-xl: 20px;');
    expect(css).toContain('--radius-md: 14px;');
    expect(css).toContain('--ease-out: cubic-bezier(0.23, 1, 0.32, 1);');
    expect(css).toContain('--type-display-size: 30px;');
    expect(css).toContain('--type-display-line: 38px;');
    expect(css).toContain('--type-display-weight: 600;');
  });

  it('writes the recap card colours', () => {
    expect(css).toContain('--recap-1: #3F6B4C;');
    expect(css).toContain('--recap-4: #2F5D4A;');
  });

  it('keeps the committed tokens.css fresh', () => {
    expect(readFileSync('src/styles/tokens.css', 'utf8')).toBe(css);
  });
});
