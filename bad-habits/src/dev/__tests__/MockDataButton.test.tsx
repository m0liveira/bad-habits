import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { previousData, SAFETY_COPY_NAME } from '@/backup/backupService';
import { MOCK_ID_PREFIX } from '@/backup/mockIds';
import type { Repository } from '@/data/repository';
import { createAppStore } from '@/state/store';
import { makeHabit, makeRevision } from '../../../test/factories';
import { createFakeRepository } from '../../../test/fakeRepository';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { MockDataButton } from '../MockDataButton';

const mockFs = jest.requireMock<{ __mock: { files: Map<string, string>; failNextWrite(): void } }>(
  'expo-file-system',
).__mock;
const SAFETY_URI = `file:///document/${SAFETY_COPY_NAME}`;

const LABEL = 'Load mockup data (replaces your data)';
const SAVED = 'Mockup data loaded. Your data is saved: Settings, Restore previous data.';
const NO_COPY = 'Mockup data loaded. There was nothing of yours to save.';
const NOTHING_CHANGED = 'Something went wrong and nothing was changed. Try again.';
const PROTECTED =
  'Your data is in Restore previous data, and mockup habits are still here. Restore it, or delete the mockup habits, then try again. Nothing was changed.';
const RUNNING = 'Another change is still running. Try again in a moment.';
const BODY_SAVED =
  'Your data is saved first. It replaces any earlier copy. Bring it back with Settings, Restore previous data. Anything you log meanwhile is lost then.';

const button = () => screen.getByRole('button', { name: LABEL });
const dialog = () => within(screen.getByTestId('confirm-modal'));
const isOpen = () => screen.getByTestId('confirm-modal', { includeHiddenElements: true });
const ask = () => fireEvent.press(button());
const choose = (name: 'Load' | 'Cancel') => fireEvent.press(dialog().getByRole('button', { name }));
const load = async () => {
  await ask();
  await choose('Load');
};
const press = { stopPropagation: () => {} };
const idsOf = (repo: Repository) => repo.loadAll().map((b) => b.habit.id);

/** A phone with these habits, its clock at noon on 2026-12-01. */
async function setup(ids: string[] = ['read']) {
  const repo = createFakeRepository();
  for (const id of ids) {
    repo.createHabit(
      makeHabit({ id, name: id }),
      makeRevision({ id: `r-${id}`, habitId: id }),
      null,
    );
  }
  const clock = { now: () => new Date(2026, 11, 1, 12) };
  const store = createAppStore(repo, clock);
  store.getState().init();
  const replaceAll = jest.spyOn(repo, 'replaceAll');
  await renderWithProviders(<MockDataButton />, { store });
  return { repo, store, replaceAll, clock };
}

beforeEach(() => mockFs.files.clear());
afterEach(() => jest.restoreAllMocks());

it('asks before replacing', async () => {
  const { repo, replaceAll } = await setup();
  await ask();
  expect(screen.getByText('Replace your data with mockup data?')).toBeTruthy();
  expect(screen.getByText(BODY_SAVED)).toBeTruthy();
  await choose('Cancel');
  expect(replaceAll).not.toHaveBeenCalled();
  expect(idsOf(repo)).toEqual(['read']);
  expect(mockFs.files.size).toBe(0);
  // It can be asked again after a Cancel.
  await ask();
  expect(screen.getByText(BODY_SAVED)).toBeTruthy();
  expect(isOpen()).toBeTruthy();
});

it.each([
  ['an empty phone', [] as string[]],
  ['a phone with only mockup data', [`${MOCK_ID_PREFIX}old`]],
])('never claims a copy on %s', async (_name, ids) => {
  await setup(ids);
  await ask();
  expect(screen.queryByText(/saved first/)).toBeNull();
  expect(screen.queryByText(/replaces any earlier copy/)).toBeNull();
  expect(screen.getByText(/no copy is saved/)).toBeTruthy();
});

it('promises a copy for mockup and own habits together', async () => {
  await setup(['read', `${MOCK_ID_PREFIX}old`]);
  await ask();
  expect(screen.getByText(BODY_SAVED)).toBeTruthy();
});

it("loads the data and keeps the phone's settings", async () => {
  const { repo, store } = await setup();
  const settings = {
    currency: 'BRL',
    weekStart: 0,
    theme: 'dark',
    eveningCheck: { enabled: false, time: '20:15' },
  } as const;
  for (const key of Object.keys(settings) as (keyof typeof settings)[]) {
    await act(() => store.getState().setSetting(key, settings[key]));
  }
  await act(() => store.getState().toggleGroup('day:fixed'));
  await load();
  expect(await screen.findByText(SAVED)).toBeTruthy();
  const bundles = Object.values(store.getState().bundles);
  expect(bundles.length).toBeGreaterThan(15);
  expect(bundles.every((b) => b.habit.id.startsWith(MOCK_ID_PREFIX))).toBe(true);
  expect(bundles.every((b) => b.habit.weekStart === 0)).toBe(true);
  expect(idsOf(repo)).toHaveLength(bundles.length);
  expect(store.getState().settings).toEqual(settings);
  expect(repo.getSetting('settings.theme')).toBe('dark');
  expect(store.getState().closedGroups).toEqual(['day:fixed']);
});

it('is made for the real today when the app still holds yesterday', async () => {
  const { store, clock } = await setup();
  clock.now = () => new Date(2026, 11, 2, 7);
  await load();
  await screen.findByText(SAVED);
  expect(store.getState().today).toBe('2026-12-02');
  const dates = Object.values(store.getState().bundles).flatMap((b) => b.logs.map((l) => l.date));
  expect(dates).toContain('2026-12-02');
});

it('says a copy was saved, or that none was needed', async () => {
  const { repo } = await setup();
  await load();
  expect(await screen.findByText(SAVED)).toBeTruthy();
  expect((await previousData(repo))?.file.data.habits.map((h) => h.id)).toEqual(['read']);

  // A second load replaces mockup data, and the copy of the real data stays as it was.
  const copy = mockFs.files.get(SAFETY_URI);
  await load();
  expect(await screen.findByText(NO_COPY)).toBeTruthy();
  expect(screen.queryByText(SAVED)).toBeNull();
  expect(mockFs.files.get(SAFETY_URI)).toBe(copy);
});

it('a protected copy explains what to do', async () => {
  const { repo, store, replaceAll } = await setup();
  await load();
  await screen.findByText(SAVED);
  const copy = mockFs.files.get(SAFETY_URI);
  const own = makeHabit({ id: 'new' });
  repo.createHabit(own, makeRevision({ id: 'r-new', habitId: 'new' }), null);
  await act(() => store.getState().init());
  replaceAll.mockClear();
  await load();
  expect(await screen.findByText(PROTECTED)).toBeTruthy();
  expect(replaceAll).not.toHaveBeenCalled();
  expect(idsOf(repo)).toContain('new');
  expect(mockFs.files.get(SAFETY_URI)).toBe(copy);
});

it('says when another replacement is running', async () => {
  const { store } = await setup();
  let other: Promise<unknown> = Promise.resolve();
  await ask();
  const { onClick } = dialog().getByRole('button', { name: 'Load' }).props;
  await act(async () => {
    other = store.getState().deleteAllData();
    // The dialog's press, while the other one has not finished.
    onClick(press);
    await other;
  });
  expect(await screen.findByText(RUNNING)).toBeTruthy();
  expect(Object.keys(store.getState().bundles)).toEqual([]);
});

it('a failure says nothing was changed', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const { repo, replaceAll } = await setup();
  mockFs.failNextWrite();
  await load();
  expect(await screen.findByText(NOTHING_CHANGED)).toBeTruthy();
  expect(warn).toHaveBeenCalled();
  expect(replaceAll).not.toHaveBeenCalled();
  expect(idsOf(repo)).toEqual(['read']);
  // The button is on again, and the next try works.
  await load();
  expect(await screen.findByText(SAVED)).toBeTruthy();
  expect(screen.queryByText(NOTHING_CHANGED)).toBeNull();
});

it('a double press loads once', async () => {
  const { store, replaceAll } = await setup();
  let finish: () => void = () => undefined;
  const real = store.getState().applyBackup;
  const applyBackup = jest.fn<ReturnType<typeof real>, Parameters<typeof real>>(
    (...args) => new Promise((done) => (finish = () => done(real(...args)))),
  );
  await act(() => store.setState({ applyBackup }));
  await ask();
  // Through the button's own handler: two `fireEvent` calls would render in between.
  const { onClick } = dialog().getByRole('button', { name: 'Load' }).props;
  await act(async () => {
    onClick(press);
    onClick(press);
  });
  expect(applyBackup).toHaveBeenCalledTimes(1);
  // Never as a restore of the copy, which would be allowed over mixed data.
  expect(applyBackup.mock.calls[0]).toHaveLength(1);
  // Off while it runs, and nothing is said before it ends.
  expect(screen.getByRole('button', { name: /oading/, disabled: true })).toBeTruthy();
  expect(screen.queryByText(/Mockup data loaded/)).toBeNull();
  await act(async () => finish());
  expect(await screen.findByText(SAVED)).toBeTruthy();
  await waitFor(() => expect(button()).toBeEnabled());
  expect(replaceAll).toHaveBeenCalledTimes(1);
});
