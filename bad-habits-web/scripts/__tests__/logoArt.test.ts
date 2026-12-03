import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { faviconSvg, sproutSvg, type Logo } from '../logoArt';

const logo = JSON.parse(readFileSync('../design-system/bad-habits/logo/logo.json', 'utf8')) as Logo;

describe('sproutSvg', () => {
  const svg = sproutSvg(logo, { ids: true });

  it('keeps ids and token fills', () => {
    expect(svg).toContain('id="sprout-leafLeft"');
    expect(svg).toContain('fill="var(--color-primary)"');
    expect(svg).toContain('fill="var(--color-bg)"');
    expect(svg).toContain('fill="var(--color-miss)"');
  });

  it('leaves out the background square', () => {
    expect(svg).not.toContain('M0 0H108V108H0Z');
  });

  it('drops ids when asked', () => {
    expect(sproutSvg(logo, { ids: false })).not.toContain('id=');
  });
});

describe('faviconSvg', () => {
  it('includes the background with literal hex', () => {
    const svg = faviconSvg(logo, { bg: '#F6F1E7', primary: '#3F6B4C', miss: '#B5654A' });
    expect(svg).toContain('M0 0H108V108H0Z');
    expect(svg).toContain('#F6F1E7');
    expect(svg).not.toContain('var(');
  });
});
