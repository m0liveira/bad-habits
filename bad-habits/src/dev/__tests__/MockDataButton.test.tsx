import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { previousData, SAFETY_COPY_NAME } from '@/backup/backupService';
import { MOCK_ID_PREFIX } from '@/backup/mockIds';
import type { Repository } from '@/data/repository';
import { createAppStore } from '@/state/store';
import { makeHabit, makeRevision } from '../../../test/factories';
import { createFakeRepository } from '../../../test/fakeRepository';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { mockBackup } from '../mockData';
import { MockDataButton } from '../MockDataButton';

jest.mock('../mockData', () => {
  const real = jest.requireActual<typeof import('../mockData')>('../mockData');
  return { mockBackup: jest.fn(real.mockBackup) };
});
const generate = jest.mocked(mockBackup);
const real = jest.requireActual<typeof import('../mockData')>('../mockData');

const mockFs = jest.requireMock<{ __mock: { files: Map<string, string>; failNextWrite(): void } }>(
  'expo-file-system',
).__mock;
const SAFETY_URI = `file:///document/${SAFETY_COPY_NAME}`;

const LABEL = 'Load mockup data (replaces your data)';
const LOADING = 'Loading mockup data…';
const SAVED = 'Mockup data loaded. Your data is saved: Settings, Restore previous data.';
const NO_COPY = 'Mockup data loaded. There was nothing of yours to save.';
const COPY_STAYS =
  'Mockup data loaded. Your earlier copy is still in Settings, Restore previous data.';
const NOTHING_CHANGED = 'Something went wrong and nothing was changed. Try again.';
const PROTECTED =
  'Your data is in Restore previous data, and mockup habits are still here. Restore it, or delete the mockup habits, then try again. Nothing was changed.';
const RUNNING = 'Another change is still running. Try again in a moment.';
const BODY_SAVED =
  'Your data is saved first. It replaces any earlier copy. Bring it back with Settings, Restore previous data. Anything you log meanwhile is lost then.';
const BODY_MIXED =
  'This phone holds mockup habits and your own together. If a copy of your data is already saved, nothing is changed. If there is none, everything here is saved first.';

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
  const view = await renderWithProviders(<MockDataButton />, { store });
  return { repo, store, replaceAll, clock, view };
}

beforeEach(() => {
  mockFs.files.clear();
  generate.mockReset().mockImplementation(real.mockBackup);
});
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

it('promises a copy over mockup and own habits together only when there is none', async () => {
  const { repo } = await setup(['read', `${MOCK_ID_PREFIX}old`]);
  await ask();
  expect(screen.getByText(BODY_MIXED)).toBeTruthy();
  expect(screen.queryByText(BODY_SAVED)).toBeNull();
  // And there is none here, so everything is saved.
  await choose('Load');
  expect(await screen.findByText(SAVED)).toBeTruthy();
  const saved = await previousData(repo);
  expect(saved?.file.data.habits.map((h) => h.id).sort()).toEqual([`${MOCK_ID_PREFIX}old`, 'read']);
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

it('says a copy was saved, and then that this copy stays', async () => {
  const { repo, store } = await setup();
  await load();
  expect(await screen.findByText(SAVED)).toBeTruthy();
  expect((await previousData(repo))?.file.data.habits.map((h) => h.id)).toEqual(['read']);

  // A second load replaces mockup data, and the copy of the real data stays as it was.
  const copy = mockFs.files.get(SAFETY_URI);
  await load();
  expect(await screen.findByText(COPY_STAYS)).toBeTruthy();
  expect(screen.queryByText(SAVED)).toBeNull();
  expect(mockFs.files.get(SAFETY_URI)).toBe(copy);

  // Nor does an empty phone write one.
  await act(async () => void (await store.getState().deleteAllData()));
  await load();
  expect(await screen.findByText(COPY_STAYS)).toBeTruthy();
  expect(mockFs.files.get(SAFETY_URI)).toBe(copy);
});

it.each([
  ['an empty phone', [] as string[]],
  ['mockup data', [`${MOCK_ID_PREFIX}old`]],
])('claims no earlier copy over %s without one', async (_name, ids) => {
  await setup(ids);
  await load();
  expect(await screen.findByText(NO_COPY)).toBeTruthy();
  expect(mockFs.files.size).toBe(0);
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
  await ask();
  expect(screen.getByText(BODY_MIXED)).toBeTruthy();
  await choose('Load');
  expect(await screen.findByText(PROTECTED)).toBeTruthy();
  expect(replaceAll).not.toHaveBeenCalled();
  expect(idsOf(repo)).toContain('new');
  expect(mockFs.files.get(SAFETY_URI)).toBe(copy);
});

it('says when another replacement is running', async () => {
  const { store } = await setup();
  let other: Promise<unknown> = Promise.resolve();
  // It starts while the data is being made, and has not ended when the load begins.
  generate.mockImplementationOnce((...args) => {
    other = store.getState().deleteAllData();
    return real.mockBackup(...args);
  });
  await load();
  expect(await screen.findByText(RUNNING)).toBeTruthy();
  await act(async () => void (await other));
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
  const apply = store.getState().applyBackup;
  const applyBackup = jest.fn<ReturnType<typeof apply>, Parameters<typeof apply>>(
    (...args) => new Promise((done) => (finish = () => done(apply(...args)))),
  );
  await act(() => store.setState({ applyBackup }));
  await ask();
  // Through the button's own handler: two `fireEvent` calls would render in between.
  const { onClick } = dialog().getByRole('button', { name: 'Load' }).props;
  await act(async () => {
    onClick(press);
    onClick(press);
  });
  await waitFor(() => expect(applyBackup).toHaveBeenCalledTimes(1));
  expect(generate).toHaveBeenCalledTimes(1);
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

/** Holds the frame the load waits for until `frame()` runs it. */
function holdFrame() {
  const frames: FrameRequestCallback[] = [];
  jest.spyOn(global, 'requestAnimationFrame').mockImplementation((cb) => frames.push(cb));
  return () => act(async () => frames.splice(0).forEach((cb) => cb(0)));
}

it('shows that it is loading for a frame before it makes the data', async () => {
  await setup();
  const frame = holdFrame();
  await load();
  expect(screen.getByRole('button', { name: LOADING, disabled: true })).toBeTruthy();
  expect(generate).not.toHaveBeenCalled();
  await frame();
  expect(await screen.findByText(SAVED)).toBeTruthy();
  expect(button()).toBeEnabled();
  expect(generate).toHaveBeenCalledTimes(1);
});

it('leaving the gallery during the wait still loads, with nothing left to show', async () => {
  const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const { repo, view } = await setup();
  const frame = holdFrame();
  await load();
  expect(generate).not.toHaveBeenCalled();
  await view.unmount();
  await frame();
  await waitFor(() => expect(idsOf(repo)).not.toContain('read'));
  expect((await previousData(repo))?.file.data.habits.map((h) => h.id)).toEqual(['read']);
  expect(error).not.toHaveBeenCalled();
});

it('tells about a failure in making the data, and can be tried again', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const { repo } = await setup();
  generate.mockImplementationOnce(() => {
    throw new Error('boom');
  });
  await load();
  expect(await screen.findByText(NOTHING_CHANGED)).toBeTruthy();
  expect(idsOf(repo)).toEqual(['read']);
  await load();
  expect(await screen.findByText(SAVED)).toBeTruthy();
});
