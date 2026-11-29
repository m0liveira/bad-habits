import { existsSync } from 'fs';
import { join } from 'path';

// Expo Router uses src/app/ as the routes root whenever that folder exists, even
// when it is empty, and then ignores app/. On a device that shows "Unmatched route".
describe('routes root', () => {
  it('has no src/app folder that would replace app/ as the routes root', () => {
    const projectRoot = join(__dirname, '..', '..');
    expect(existsSync(join(projectRoot, 'app', '_layout.tsx'))).toBe(true);
    expect(existsSync(join(projectRoot, 'src', 'app'))).toBe(false);
  });
});
