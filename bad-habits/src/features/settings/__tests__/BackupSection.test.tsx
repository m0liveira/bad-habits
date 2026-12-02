import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import * as service from '@/backup/backupService';
import { emptyBackup, type BackupFile } from '@/backup/backupFile';
import { createAppStore } from '@/state/store';
import { palettes } from '@/theme/tokens';
import { makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { SettingsScreen } from '../SettingsScreen';

jest.mock('@/backup/backupService');
let mockPathname = '/settings';
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => mockPathname,
}));

const mocked = jest.mocked(service);
const file = {
  app: 'bad-habits',
  format: 1,
  exportedAt: '2026-11-29T10:00:00.000Z',
  // The store reads the habits a backup brings (to mark onboarding seen).
  data: emptyBackup(new Date(2026, 10, 29)).data,
} as BackupFile;
const okResult = {
  ok: true,
  file,
  summary: { habits: 2, entries: 1240, exportedAt: file.exportedAt },
} as const;

/** A safety copy saved on `day` of November 2026 that holds `logs` entries. */
function copyOf(day: number, logs = 0) {
  const saved = emptyBackup(new Date(2026, 10, day, 8));
  saved.data.logs = Array.from({ length: logs }, () => makeLog('2026-11-01', 1));
  return { exportedAt: saved.exportedAt, file: saved };
}

const MOCK_ID = 'mock-read';

/** A phone with one habit of the person's own, unless `empty` or other `ids` are given. */
async function setup({ empty = false, ids = ['read'] }: { empty?: boolean; ids?: string[] } = {}) {
  const repo = createFakeRepository();
  for (const id of empty ? [] : ids) {
    repo.createHabit(makeHabit({ id }), makeRevision({ id: `rev-${id}`, habitId: id }), null);
  }
  const store = createAppStore(repo, { now: () => new Date(2026, 10, 29, 9) });
  store.getState().init();
  const view = await renderWithProviders(<SettingsScreen />, { store });
  return Object.assign(store, { rerender: () => view.rerender(<SettingsScreen />) });
}

const button = (name: string) => screen.getByRole('button', { name });
const dialog = () => within(screen.getByTestId('confirm-modal'));

async function confirmTyped(word: 'delete' | 'replace') {
  await fireEvent.changeText(screen.getByLabelText(`Type "${word}" to confirm`), word);
  await fireEvent.press(
    dialog().getByRole('button', { name: word === 'delete' ? 'Delete' : 'Replace' }),
  );
}

async function deleteAll() {
  await fireEvent.press(button('Delete all data'));
  await confirmTyped('delete');
}

const NOTHING_CHANGED = 'Something went wrong and nothing was changed. Try again.';
const DELETED = 'Everything was deleted. A copy is saved on this phone.';
const PROTECTED =
  'Your data is in Restore previous data, and mockup habits are still here. Restore it, or delete the mockup habits, then try again. Nothing was changed.';

beforeEach(() => {
  mockPathname = '/settings';
  mocked.pickBackup.mockReset();
  mocked.previousData.mockReset().mockResolvedValue(null);
  mocked.applyBackup.mockReset().mockResolvedValue({ savedPrevious: true });
  mocked.exportBackup.mockReset().mockResolvedValue();
});
afterEach(() => jest.restoreAllMocks());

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
    expect(
      screen.getByText(
        '2 habits, 1,240 entries, exported Nov 29. This replaces all the habits, history and settings on this phone. Your current data is saved first, so you can restore it from Settings. It replaces any earlier copy.',
      ),
    ).toBeTruthy();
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
    expect(screen.queryByText(/saved first|earlier copy/)).toBeNull();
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

    for (const name of [
      'Export backup',
      'Import backup',
      'Restore previous data',
      'Delete all data',
    ]) {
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

  it('promises no safety copy on import when only mockup data is on the phone', async () => {
    await setup({ ids: [MOCK_ID] });
    mocked.pickBackup.mockResolvedValue(okResult);
    await fireEvent.press(button('Import backup'));
    expect(await screen.findByText(/2 habits, 1,240 entries, exported Nov 29/)).toBeTruthy();
    expect(screen.queryByText(/saved first|earlier copy/)).toBeNull();
  });

  it('a protected copy explains what to do on import', async () => {
    await setup({ ids: ['read', MOCK_ID] });
    mocked.pickBackup.mockResolvedValue(okResult);
    mocked.applyBackup.mockRejectedValue(new service.ProtectedCopyError());
    await fireEvent.press(button('Import backup'));
    await confirmTyped('replace');
    expect(await screen.findByText(PROTECTED)).toBeTruthy();
    expect(button('Import backup')).toBeEnabled();
  });

  it('Import never passes restoringPrevious', async () => {
    await setup();
    mocked.pickBackup.mockResolvedValue(okResult);
    await fireEvent.press(button('Import backup'));
    await confirmTyped('replace');
    expect(mocked.applyBackup).toHaveBeenCalledTimes(1);
    expect(mocked.applyBackup.mock.calls[0][3]?.restoringPrevious).toBeFalsy();
  });

  it('a double press on Import opens one picker', async () => {
    await setup();
    mocked.pickBackup.mockResolvedValue({ status: 'cancelled' });
    const { onClick } = button('Import backup').props;
    await act(async () => {
      onClick({});
      onClick({});
    });
    expect(mocked.pickBackup).toHaveBeenCalledTimes(1);
    await fireEvent.press(button('Import backup'));
    expect(mocked.pickBackup).toHaveBeenCalledTimes(2);
  });
});

describe('Restore previous data', () => {
  it('passes restoringPrevious', async () => {
    const copy = copyOf(20);
    mocked.previousData.mockResolvedValue(copy);
    await setup();
    await fireEvent.press(await screen.findByRole('button', { name: 'Restore previous data' }));
    await confirmTyped('replace');
    expect(mocked.applyBackup).toHaveBeenCalledTimes(1);
    expect(mocked.applyBackup.mock.calls[0][1]).toBe(copy.file);
    expect(mocked.applyBackup.mock.calls[0][3]).toEqual({ restoringPrevious: true });
  });

  it('shows and restores the copy on disk when it is pressed, not the one read before', async () => {
    mocked.previousData.mockResolvedValue(copyOf(20, 1));
    await setup();
    await screen.findByText('Saved Nov 20');
    const newer = copyOf(25, 2);
    mocked.previousData.mockResolvedValue(newer);
    await fireEvent.press(button('Restore previous data'));
    expect(await screen.findByText(/0 habits, 2 entries, exported Nov 25/)).toBeTruthy();
    expect(screen.getByText('Saved Nov 25')).toBeTruthy();
    await confirmTyped('replace');
    expect(mocked.applyBackup.mock.calls[0][1]).toBe(newer.file);
  });

  it('applies the file it showed, even when another is read before the confirmation', async () => {
    const shown = copyOf(20);
    mocked.previousData.mockResolvedValue(shown);
    const { rerender } = await setup();
    await fireEvent.press(await screen.findByRole('button', { name: 'Restore previous data' }));
    mocked.previousData.mockResolvedValue(copyOf(25));
    mockPathname = '/';
    await rerender();
    mockPathname = '/settings';
    await rerender();
    expect(screen.getByText('Saved Nov 25')).toBeTruthy();
    await confirmTyped('replace');
    expect(mocked.applyBackup.mock.calls[0][1]).toBe(shown.file);
  });

  it('says so and goes away when the copy is gone', async () => {
    mocked.previousData.mockResolvedValue(copyOf(20));
    await setup();
    await screen.findByText('Saved Nov 20');
    mocked.previousData.mockResolvedValue(null);
    await fireEvent.press(button('Restore previous data'));
    expect(
      await screen.findByText("The saved copy can't be read right now. Nothing was changed."),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Restore previous data' })).toBeNull();
    expect(screen.queryByText('Replace everything with this backup?')).toBeNull();
    expect(button('Import backup')).toBeEnabled();
  });

  it('promises no new copy over mockup and own habits together, as none is written', async () => {
    mocked.previousData.mockResolvedValue(copyOf(20));
    await setup({ ids: ['read', MOCK_ID] });
    await fireEvent.press(await screen.findByRole('button', { name: 'Restore previous data' }));
    expect(await screen.findByText(/exported Nov 20/)).toBeTruthy();
    expect(screen.queryByText(/saved first|earlier copy/)).toBeNull();
  });

  it('is read again when the tab is shown again', async () => {
    const { rerender } = await setup();
    expect(screen.queryByRole('button', { name: 'Restore previous data' })).toBeNull();
    mockPathname = '/dev/gallery';
    await rerender();
    mocked.previousData.mockResolvedValue(copyOf(28));
    mockPathname = '/settings';
    await rerender();
    expect(await screen.findByText('Saved Nov 28')).toBeTruthy();
  });

  it('is read again when a replacement made elsewhere ends while Settings is shown', async () => {
    const store = await setup();
    expect(screen.queryByRole('button', { name: 'Restore previous data' })).toBeNull();
    mocked.previousData.mockResolvedValue(copyOf(28));
    await act(async () => void (await store.getState().applyBackup(copyOf(1).file)));
    expect(await screen.findByText('Saved Nov 28')).toBeTruthy();
  });

  it('is read again after a failed replacement', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mocked.previousData.mockResolvedValue(copyOf(20));
    await setup();
    await screen.findByText('Saved Nov 20');
    mocked.applyBackup.mockImplementation(async () => {
      mocked.previousData.mockResolvedValue(copyOf(25));
      throw new Error('boom');
    });
    await deleteAll();
    expect(await screen.findByText('Saved Nov 25')).toBeTruthy();
    expect(screen.getByText(NOTHING_CHANGED)).toBeTruthy();
  });

  it('keeps what a later read found when an earlier one ends after it', async () => {
    let endFirst: (copy: null) => void = () => undefined;
    mocked.previousData.mockReturnValueOnce(new Promise((resolve) => (endFirst = resolve)));
    await setup();
    mocked.previousData.mockResolvedValue(copyOf(29));
    await deleteAll();
    expect(await screen.findByText('Saved Nov 29')).toBeTruthy();
    await act(async () => endFirst(null));
    expect(screen.getByText('Saved Nov 29')).toBeTruthy();
  });
});

describe('Delete all data', () => {
  it('deletes everything after typing delete', async () => {
    const store = await setup();
    mocked.applyBackup.mockImplementation(async (repo, backup) => {
      repo.replaceAll(backup.data);
      mocked.previousData.mockResolvedValue(copyOf(29));
      return { savedPrevious: true };
    });
    await fireEvent.press(button('Delete all data'));
    expect(screen.getByText('Delete all data?')).toBeTruthy();
    expect(
      screen.getByText(
        'This deletes all habits and history, and resets settings. A copy is saved on this phone first, so you can bring it back with Restore previous data. It replaces any earlier copy.',
      ),
    ).toBeTruthy();
    const confirm = () => dialog().getByRole('button', { name: 'Delete' });
    expect(confirm()).toBeDisabled();
    await fireEvent.press(confirm());
    expect(mocked.applyBackup).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Type "delete" to confirm'), 'Delete');
    const { onClick } = confirm().props;
    await act(async () => {
      onClick({});
      onClick({});
    });
    const message = await screen.findByText(DELETED);
    expect(message.parent?.props.accessibilityLiveRegion).toBe('polite');
    expect(mocked.applyBackup).toHaveBeenCalledTimes(1);
    expect(mocked.applyBackup.mock.calls[0][1]).toEqual(emptyBackup(new Date(2026, 10, 29, 9)));
    expect(mocked.applyBackup.mock.calls[0][3]?.restoringPrevious).toBeFalsy();
    expect(store.getState().bundles).toEqual({});
    expect(button('Restore previous data')).toBeEnabled();
    expect(button('Delete all data')).toBeDisabled();
    expect(screen.queryByText('Delete all data?')).toBeNull();
  });

  it('Cancel deletes nothing', async () => {
    await setup();
    await fireEvent.press(button('Delete all data'));
    await fireEvent.changeText(screen.getByLabelText('Type "delete" to confirm'), 'delete');
    await fireEvent.press(dialog().getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Delete all data?')).toBeNull();
    expect(mocked.applyBackup).not.toHaveBeenCalled();
    // Opened again, it asks for the word again.
    await fireEvent.press(button('Delete all data'));
    expect(dialog().getByRole('button', { name: 'Delete' })).toBeDisabled();
  });

  it('is off with no habits', async () => {
    await setup({ empty: true });
    expect(button('Delete all data')).toBeDisabled();
    await fireEvent.press(button('Delete all data'));
    expect(screen.queryByText('Delete all data?')).toBeNull();
  });

  it('is last and uses the danger tone', async () => {
    mocked.previousData.mockResolvedValue(copyOf(20));
    await setup();
    await screen.findByText('Saved Nov 20');
    const rows = within(screen.getByTestId('form-group-Your data')).getAllByRole('button');
    expect(rows.map((r) => r.props.accessibilityLabel)).toEqual([
      'Export backup',
      'Import backup',
      'Restore previous data',
      'Delete all data',
    ]);
    const background = (el: (typeof rows)[number]) =>
      (StyleSheet.flatten(el.props.style) as { backgroundColor?: string }).backgroundColor;
    expect(background(rows[3])).toBe(palettes.light.danger);
    await fireEvent.press(rows[3]);
    expect(background(dialog().getByRole('button', { name: 'Delete' }))).toBe(
      palettes.light.danger,
    );
  });

  it('says nothing is saved when only mockup data is on the phone', async () => {
    await setup({ ids: [MOCK_ID] });
    mocked.applyBackup.mockResolvedValue({ savedPrevious: false });
    await fireEvent.press(button('Delete all data'));
    expect(
      screen.getByText(
        'This deletes all habits and history, and resets settings. This is mockup data, so no copy is saved.',
      ),
    ).toBeTruthy();
    await confirmTyped('delete');
    expect(await screen.findByText('Everything was deleted.')).toBeTruthy();
    expect(screen.queryByText(/copy is saved/)).toBeNull();
  });

  it('says a copy is saved when there are mockup and own habits', async () => {
    await setup({ ids: [MOCK_ID, 'read'] });
    await fireEvent.press(button('Delete all data'));
    expect(screen.getByText(/A copy is saved on this phone first/)).toBeTruthy();
  });

  it('a failure says nothing was changed, and it can be tried again', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await setup();
    mocked.applyBackup.mockRejectedValueOnce(new Error('No space left on device'));
    await deleteAll();
    expect(await screen.findByText(NOTHING_CHANGED)).toBeTruthy();
    expect(warn).toHaveBeenCalledTimes(1);
    await deleteAll();
    expect(await screen.findByText(DELETED)).toBeTruthy();
    expect(screen.queryByText(NOTHING_CHANGED)).toBeNull();
    expect(mocked.applyBackup).toHaveBeenCalledTimes(2);
  });

  it('a protected copy explains what to do', async () => {
    await setup({ ids: ['read', MOCK_ID] });
    mocked.applyBackup.mockRejectedValue(new service.ProtectedCopyError());
    await deleteAll();
    expect(await screen.findByText(PROTECTED)).toBeTruthy();
  });

  it('says so when another change is still running, without claiming nothing changed', async () => {
    await setup();
    mocked.applyBackup.mockRejectedValue(new service.ReplacementRunningError());
    await deleteAll();
    expect(
      await screen.findByText('Another change is still running. Try again in a moment.'),
    ).toBeTruthy();
    expect(screen.queryByText(/nothing was changed/i)).toBeNull();
  });

  it('turns the buttons off while it runs', async () => {
    mocked.previousData.mockResolvedValue(copyOf(20));
    await setup();
    await screen.findByText('Saved Nov 20');
    let finish: (value: { savedPrevious: boolean }) => void = () => undefined;
    mocked.applyBackup.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await deleteAll();
    const names = ['Export backup', 'Import backup', 'Restore previous data', 'Delete all data'];
    for (const name of names) expect(button(name)).toBeDisabled();
    await act(async () => finish({ savedPrevious: true }));
    for (const name of names) expect(button(name)).toBeEnabled();
  });

  it('its message is cleared when the tab is shown again', async () => {
    const { rerender } = await setup();
    await deleteAll();
    expect(await screen.findByText(DELETED)).toBeTruthy();
    mockPathname = '/dev/gallery';
    await rerender();
    mockPathname = '/settings';
    await rerender();
    expect(screen.queryByText(DELETED)).toBeNull();
  });

  it('its dialog closes when another row was pressed in the same moment', async () => {
    await setup();
    mocked.pickBackup.mockResolvedValue(okResult);
    const openDelete = button('Delete all data').props.onClick;
    const openImport = button('Import backup').props.onClick;
    await act(async () => {
      openDelete({});
      openImport({});
    });
    expect(await screen.findByText('Replace everything with this backup?')).toBeTruthy();
    expect(screen.queryByText('Delete all data?')).toBeNull();
  });
});
