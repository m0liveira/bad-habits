import { describe, expect, it } from 'vitest';
import { LINKS, SITE_URL } from '../config';

describe('config', () => {
  it('points the download at the latest release asset', () => {
    expect(LINKS.download).toBe(
      'https://github.com/m0liveira/bad-habits/releases/latest/download/bad-habits.apk',
    );
  });

  it('links the releases page and the repo', () => {
    expect(LINKS.releases).toBe('https://github.com/m0liveira/bad-habits/releases/latest');
    expect(LINKS.repo).toBe('https://github.com/m0liveira/bad-habits');
  });

  it('links the README and the license', () => {
    expect(LINKS.readme).toBe('https://github.com/m0liveira/bad-habits#readme');
    expect(LINKS.license).toBe('https://github.com/m0liveira/bad-habits/blob/main/LICENSE');
  });

  it('serves the site from the project path', () => {
    expect(SITE_URL).toBe('https://m0liveira.github.io/bad-habits/');
    expect(SITE_URL.endsWith('/bad-habits/')).toBe(true);
  });

  it('has no test count', async () => {
    expect(await import('../config')).not.toHaveProperty('TEST_COUNT_TEXT');
  });
});
