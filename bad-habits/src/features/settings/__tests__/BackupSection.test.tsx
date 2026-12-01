import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as service from '@/backup/backupService';
import type { BackupFile } from '@/backup/backupFile';
import { createAppStore } from '@/state/store';
import { makeHabit, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { SettingsScreen } from '../SettingsScreen';

jest.mock('@/backup/backupService');
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/settings',
}));

const mocked = jest.mocked(service);
const file = { app: 'bad-habits', format: 1, exportedAt: '2026-11-29T10:00:00.000Z' } as BackupFile;
const okResult = {
  ok: true,
  file,
  summary: { habits: 2, entries: 1240, exportedAt: file.exportedAt },
} as const;

/** A phone with one habit, unless `empty`. */
async function setup({ empty = false } = {}) {
  const repo = createFakeRepository();
  if (!empty) repo.createHabit(makeHabit(), makeRevision(), null);
  const store = createAppStore(repo, { now: () => new Date(2026, 10, 29, 9) });
  store.getState().init();
  await renderWithProviders(<SettingsScreen />, { store });
  return store;
}

beforeEach(() => {
  mocked.pickBackup.mockReset();
  mocked.previousData.mockResolvedValue(null);
  mocked.applyBackup.mockResolvedValue({ savedPrevious: true });
  mocked.exportBackup.mockResolvedValue();
});

describe('Backup section', () => {
  it('exports from Settings', async () => {
    await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Export backup' }));
    expect(mocked.exportBackup).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the picker is cancelled', async () => {
    await setup();
    mocked.pickBackup.mockResolvedValue({ status: 'cancelled' });
    await fireEvent.press(screen.getByRole('button', { name: 'Import backup' }));
    expect(mocked.applyBackup).not.toHaveBeenCalled();
    expect(screen.queryByText('Replace everything with this backup?')).toBeNull();
  });

  it('explains a damaged file and changes nothing', async () => {
    await setup();
    mocked.pickBackup.mockResolvedValue({ ok: false, reason: 'invalid' });
    await fireEvent.press(screen.getByRole('button', { name: 'Import backup' }));
    expect(
      await screen.findByText(
        "This file isn't a Bad Habits backup, or it's damaged. Nothing was changed.",
      ),
    ).toBeTruthy();
    expect(mocked.applyBackup).not.toHaveBeenCalled();
  });

  it('tells the person to update for a newer backup', async () => {
    await setup();
    mocked.pickBackup.mockResolvedValue({ ok: false, reason: 'newer' });
    await fireEvent.press(screen.getByRole('button', { name: 'Import backup' }));
    expect(
      await screen.findByText(
        'This backup is from a newer version of Bad Habits. Update the app, then try again.',
      ),
    ).toBeTruthy();
  });

  it('explains a file over 20 MB', async () => {
    await setup();
    mocked.pickBackup.mockResolvedValue({ ok: false, reason: 'tooLarge' });
    await fireEvent.press(screen.getByRole('button', { name: 'Import backup' }));
    expect(
      await screen.findByText(
        "This file is larger than 20 MB, so it can't be a Bad Habits backup. Nothing was changed.",
      ),
    ).toBeTruthy();
  });

  it('asks for the word replace before importing', async () => {
    await setup();
    mocked.pickBackup.mockResolvedValue(okResult);
    await fireEvent.press(screen.getByRole('button', { name: 'Import backup' }));
    expect(await screen.findByText(/2 habits, 1,240 entries, exported Nov 29/)).toBeTruthy();
    expect(screen.getByText(/Your current data is saved first/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Replace' }));
    expect(mocked.applyBackup).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Type "replace" to confirm'), 'Replace');
    await fireEvent.press(screen.getByRole('button', { name: 'Replace' }));
    await waitFor(() => expect(mocked.applyBackup).toHaveBeenCalledTimes(1));
    expect(mocked.applyBackup.mock.calls[0][1]).toBe(file);
    expect(
      await screen.findByText('Backup restored. Your previous data is saved on this phone.'),
    ).toBeTruthy();
  });

  it('promises no safety copy on a phone with no habits', async () => {
    await setup({ empty: true });
    mocked.applyBackup.mockResolvedValue({ savedPrevious: false });
    mocked.pickBackup.mockResolvedValue(okResult);
    await fireEvent.press(screen.getByRole('button', { name: 'Import backup' }));
    expect(await screen.findByText(/2 habits, 1,240 entries, exported Nov 29/)).toBeTruthy();
    expect(screen.queryByText(/saved first/)).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Type "replace" to confirm'), 'replace');
    await fireEvent.press(screen.getByRole('button', { name: 'Replace' }));
    expect(await screen.findByText('Backup restored.')).toBeTruthy();
    expect(screen.queryByText(/previous data is saved/)).toBeNull();
  });

  it('turns the buttons off while an import is running', async () => {
    mocked.previousData.mockResolvedValue({ exportedAt: '2026-11-20T08:00:00.000Z', file });
    await setup();
    let finish: (value: { savedPrevious: boolean }) => void = () => undefined;
    mocked.applyBackup.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    mocked.pickBackup.mockResolvedValue(okResult);
    await fireEvent.press(await screen.findByRole('button', { name: 'Import backup' }));
    await fireEvent.changeText(screen.getByLabelText('Type "replace" to confirm'), 'replace');
    await fireEvent.press(screen.getByRole('button', { name: 'Replace' }));

    for (const name of ['Export backup', 'Import backup', 'Restore previous data']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Import backup' }));
    expect(mocked.pickBackup).toHaveBeenCalledTimes(1);

    finish({ savedPrevious: true });
    expect(
      await screen.findByText('Backup restored. Your previous data is saved on this phone.'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Import backup' })).toBeEnabled();
  });

  it('offers to restore previous data when a safety copy exists', async () => {
    mocked.previousData.mockResolvedValue({ exportedAt: '2026-11-20T08:00:00.000Z', file });
    await setup();
    expect(await screen.findByRole('button', { name: 'Restore previous data' })).toBeTruthy();
    expect(screen.getByText('Saved Nov 20')).toBeTruthy();
  });

  it("shows the export date on the phone's calendar, not UTC", async () => {
    await setup();
    // 23:30 local on Nov 29 is already Nov 30 in UTC for any zone west of Greenwich.
    const exportedAt = new Date(2026, 10, 29, 23, 30).toISOString();
    mocked.pickBackup.mockResolvedValue({
      ...okResult,
      summary: { ...okResult.summary, exportedAt },
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Import backup' }));
    expect(await screen.findByText(/exported Nov 29/)).toBeTruthy();
  });
});
