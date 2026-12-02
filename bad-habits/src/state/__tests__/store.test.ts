import { createFakeRepository } from '../../../test/fakeRepository';
import { makeHabit, makeLog, makeRevision } from '../../../test/factories';
import { initialDraft } from '@/features/habitForm/initialDraft';
import type { Clock } from '@/lib/clock';
import { emptyDraft, type HabitDraft } from '@/domain/habitForm';
import { createAppStore, ONBOARDING_SEEN_KEY } from '../store';
import {
  selectArchived,
  selectCompleted,
  selectHabitState,
  selectHomeSections,
} from '../selectors';
import { getAck } from '../acknowledgements';
import { groupKey, yearGroupKey } from '../homeGroups';

function makeClock(iso: string): Clock & { set(iso: string): void } {
  let current = new Date(iso);
  return {
    now: () => current,
    set(next: string) {
      current = new Date(next);
    },
  };
}

const read30: HabitDraft = {
  ...emptyDraft,
  name: ' Read ',
  icon: 'book-open',
  why: '  ',
  measure: 'minutes',
  finalGoal: 30,
};

function setup(iso = '2026-11-26T09:00:00') {
  const repo = createFakeRepository();
  const clock = makeClock(iso);
  const store = createAppStore(repo, clock);
  store.getState().init();
  return { repo, clock, store };
}

describe('app store', () => {
  it('stores icon and a trimmed unit, and drops the unit for non-count habits', () => {
    const { store } = setup();
    const id = store
      .getState()
      .createHabit({ ...read30, icon: 'dumbbell', measure: 'count', unit: ' reps ' });
    expect(store.getState().bundles[id].habit).toMatchObject({ icon: 'dumbbell', unit: 'reps' });
    store
      .getState()
      .updateHabit(id, { ...read30, icon: 'dumbbell', measure: 'count', unit: 'sets' });
    expect(store.getState().bundles[id].habit.unit).toBe('sets');
    expect(store.getState().restartDraft(id)).toMatchObject({ icon: 'dumbbell', unit: 'sets' });
    const other = store.getState().createHabit({ ...read30, icon: 'book-open', unit: 'pages' });
    expect(store.getState().bundles[other].habit.unit).toBeNull();
    expect(store.getState().restartDraft(other).unit).toBe('');
  });

  it('saves the singular for count habits only', () => {
    const { store } = setup();
    const count: HabitDraft = { ...read30, measure: 'count', unit: 'glasses', unitOne: ' glass ' };
    const id = store.getState().createHabit(count);
    const habit = (habitId: string) => store.getState().bundles[habitId].habit;
    expect(habit(id).unitOne).toBe('glass');
    expect(store.getState().restartDraft(id).unitOne).toBe('glass');
    store.getState().updateHabit(id, { ...count, unit: 'cups', unitOne: ' cup ' });
    expect(habit(id)).toMatchObject({ unit: 'cups', unitOne: 'cup' });
    const other = store.getState().createHabit({ ...count, measure: 'minutes' });
    expect(habit(other).unitOne).toBeNull();
    store.getState().updateHabit(other, { ...count, measure: 'minutes' });
    expect(habit(other).unitOne).toBeNull();
    expect(store.getState().restartDraft(other).unitOne).toBe('');
  });

  it('drafts a missing singular from the unit', () => {
    const { repo, store } = setup();
    const id = store
      .getState()
      .createHabit({ ...read30, measure: 'count', unit: 'pages', unitOne: 'page' });
    repo.updateHabitMeta(id, { unitOne: null });
    store.getState().init();
    expect(store.getState().restartDraft(id).unitOne).toBe('page');
  });

  it('creates a habit that shows in the day section with the current weekStart', () => {
    const { store } = setup();
    const id = store.getState().createHabit(read30);
    expect(selectHomeSections(store.getState()).day).toContain(id);
    const { habit } = store.getState().bundles[id];
    expect(habit.weekStart).toBe(1);
    expect(habit.name).toBe('Read');
    expect(habit.why).toBeNull();

    store.getState().setSetting('weekStart', 0);
    expect(store.getState().bundles[id].habit.weekStart).toBe(1);
    const second = store.getState().createHabit({ ...read30, name: 'Walk' });
    expect(store.getState().bundles[second].habit.weekStart).toBe(0);
    expect(store.getState().bundles[second].habit.sortOrder).toBe(1);
  });

  it('logs, deletes and restores an entry', () => {
    const { store } = setup();
    const id = store.getState().createHabit(read30);
    const entry = store.getState().logEntry(id, 6);
    expect(selectHabitState(store.getState(), id).current?.total).toBe(6);
    const removed = store.getState().deleteLog(id, entry.id);
    expect(removed).toEqual(entry);
    expect(selectHabitState(store.getState(), id).current?.total).toBe(0);
    store.getState().restoreLog(removed);
    expect(selectHabitState(store.getState(), id).current?.total).toBe(6);
    store.getState().editLog(id, entry.id, 4);
    expect(selectHabitState(store.getState(), id).current?.total).toBe(4);
  });

  it('rejects log dates before creation or after today', () => {
    const { store } = setup();
    const id = store.getState().createHabit(read30);
    expect(() => store.getState().logEntry(id, 6, '2026-10-01')).toThrow(RangeError);
    expect(() => store.getState().logEntry(id, 6, '2026-11-27')).toThrow(RangeError);
    expect(() => store.getState().logEntry('missing', 6)).toThrow(RangeError);
  });

  it('rolls over at midnight: new day starts empty and the old day is judged', () => {
    const { store, clock } = setup('2026-11-26T23:59:00');
    const id = store.getState().createHabit(read30);
    store.getState().logEntry(id, 6);
    clock.set('2026-11-27T00:01:00');
    store.getState().refreshToday();
    expect(store.getState().today).toBe('2026-11-27');
    const state = selectHabitState(store.getState(), id);
    expect(state.current?.total).toBe(0);
    expect(state.periods.find((p) => p.range.start === '2026-11-26')?.result).toBe('good');
  });

  it('memoizes habit state until the bundle changes', () => {
    const { store } = setup();
    const id = store.getState().createHabit(read30);
    const a = selectHabitState(store.getState(), id);
    expect(selectHabitState(store.getState(), id)).toBe(a);
    store.getState().logEntry(id, 6);
    expect(selectHabitState(store.getState(), id)).not.toBe(a);
  });

  it('keeps list selectors stable between writes', () => {
    const { store } = setup();
    store.getState().createHabit(read30);
    expect(selectHomeSections(store.getState())).toBe(selectHomeSections(store.getState()));
  });

  it('chooseLevelUp starts a new journey from the finished goal', () => {
    const { store, clock } = setup('2026-10-01T09:00:00');
    const id = store.getState().createHabit({ ...read30, finalGoal: 30 });
    // 4 level-ups of 14 good days, then 28 at the final level: log 30 every day to finish.
    for (let i = 0; i < 84; i++) {
      const d = new Date(2026, 9, 1 + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      clock.set(`${iso}T09:00:00`);
      store.getState().refreshToday();
      store.getState().logEntry(id, 30);
    }
    clock.set('2026-12-24T09:00:00');
    store.getState().refreshToday();
    expect(selectHabitState(store.getState(), id).awaitingFinishChoice).toBe(true);
    store.getState().chooseLevelUp(id, 60);
    const state = selectHabitState(store.getState(), id);
    expect(state.ladder[0]).toBe(30);
    expect(state.ladder[state.ladder.length - 1]).toBe(60);
    expect(state.awaitingFinishChoice).toBe(false);
    expect(store.getState().bundles[id].decisions.at(-1)?.payload).toEqual({ newFinalGoal: 60 });
  });

  it('chooseLevelUp throws for cut_down habits', () => {
    const { store } = setup();
    const id = store.getState().createHabit({
      ...emptyDraft,
      name: 'Phone',
      kind: 'cut_down',
      measure: 'minutes',
      baseline: 120,
      limit: 30,
    });
    expect(() => store.getState().chooseLevelUp(id, 10)).toThrow();
  });

  describe('onboarding seen', () => {
    it('starts unseen and remembers being seen across a restart', () => {
      const { repo, store } = setup();
      expect(store.getState().onboardingSeen).toBe(false);
      store.getState().markOnboardingSeen();
      expect(store.getState().onboardingSeen).toBe(true);
      expect(repo.getSetting(ONBOARDING_SEEN_KEY)).toBe(true);
      const next = createAppStore(repo, makeClock('2026-11-26T09:00:00'));
      next.getState().init();
      expect(next.getState().onboardingSeen).toBe(true);
    });

    it.each([['yes'], [1], [{}]])('counts a stored value that is not true as unseen', (v) => {
      const { repo, store } = setup();
      repo.setSetting(ONBOARDING_SEEN_KEY, v);
      store.getState().init();
      expect(store.getState().onboardingSeen).toBe(false);
    });

    it('a failed write is logged, not thrown, and counts as seen for this run only', () => {
      const { repo, store } = setup();
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const real = repo.setSetting.bind(repo);
      repo.setSetting = (key, value) => {
        if (key === ONBOARDING_SEEN_KEY) throw new Error('disk full');
        real(key, value);
      };
      expect(() => store.getState().markOnboardingSeen()).not.toThrow();
      expect(store.getState().onboardingSeen).toBe(true);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('onboarding'), expect.any(Error));
      // Nothing was saved, so the next start tries again.
      const next = createAppStore(repo, makeClock('2026-11-26T09:00:00'));
      next.getState().init();
      expect(next.getState().onboardingSeen).toBe(false);
      warn.mockRestore();
    });

    it('a failed write stays seen through a reload in the same run (seen only goes false to true)', async () => {
      const { repo, store } = setup();
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const real = repo.setSetting.bind(repo);
      repo.setSetting = (key, value) => {
        if (key === ONBOARDING_SEEN_KEY) throw new Error('disk full');
        real(key, value);
      };
      store.getState().markOnboardingSeen();
      await store.getState().deleteAllData();
      expect(store.getState().onboardingSeen).toBe(true);
      store.getState().init();
      expect(store.getState().onboardingSeen).toBe(true);
      warn.mockRestore();
    });

    it('nothing stored is an install from before onboarding: unseen, not pending', () => {
      const { store } = setup();
      expect(store.getState().onboardingSeen).toBe(false);
      expect(store.getState().onboardingPending).toBe(false);
    });

    it('remembers a fresh phone as stored unseen (false), across a restart', () => {
      const { repo, store } = setup();
      store.getState().markOnboardingPending();
      expect(repo.getSetting(ONBOARDING_SEEN_KEY)).toBe(false);
      expect(store.getState().onboardingPending).toBe(true);
      expect(store.getState().onboardingSeen).toBe(false);
      const next = createAppStore(repo, makeClock('2026-11-26T09:00:00'));
      next.getState().init();
      expect(next.getState().onboardingPending).toBe(true);
      expect(next.getState().onboardingSeen).toBe(false);
    });

    it('never writes unseen over seen', () => {
      const { repo, store } = setup();
      store.getState().markOnboardingSeen();
      store.getState().markOnboardingPending();
      expect(repo.getSetting(ONBOARDING_SEEN_KEY)).toBe(true);
      expect(store.getState().onboardingPending).toBe(false);
    });

    it('a failed unseen write is logged, not thrown', () => {
      const { repo, store } = setup();
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      repo.setSetting = () => {
        throw new Error('disk full');
      };
      expect(() => store.getState().markOnboardingPending()).not.toThrow();
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('onboarding'), expect.any(Error));
      warn.mockRestore();
    });
  });

  describe('closed groups', () => {
    it('remembers closed groups across a restart', () => {
      const { repo, store } = setup();
      expect(store.getState().closedGroups).toEqual([]);
      store.getState().toggleGroup('day:build_up');
      expect(store.getState().closedGroups).toEqual(['day:build_up']);
      const next = createAppStore(repo, makeClock('2026-11-26T09:00:00'));
      next.getState().init();
      expect(next.getState().closedGroups).toEqual(['day:build_up']);
    });

    it('toggling again opens it', () => {
      const { store } = setup();
      store.getState().toggleGroup('week:fixed');
      store.getState().toggleGroup('week:fixed');
      expect(store.getState().closedGroups).toEqual([]);
    });

    it.each([['x'], [[1]], [{}]])('ignores a stored value that is not a list of strings', (v) => {
      const { repo, store } = setup();
      repo.setSetting('home.closedGroups', v);
      store.getState().init();
      expect(store.getState().closedGroups).toEqual([]);
    });

    it('keeps closed groups through an init after a backup import', () => {
      const { store } = setup();
      store.getState().toggleGroup('day:fixed');
      store.getState().init();
      expect(store.getState().closedGroups).toEqual(['day:fixed']);
    });

    it('a new habit opens its group and leaves the other closed groups closed', () => {
      const { repo, store } = setup();
      store.getState().toggleGroup('day:build_up');
      store.getState().toggleGroup('week:build_up');
      store.getState().createHabit(read30);
      expect(store.getState().closedGroups).toEqual(['week:build_up']);
      expect(repo.getSetting('home.closedGroups')).toEqual(['week:build_up']);
    });

    it('restoring an archived habit opens its group', () => {
      const { repo, store } = setup();
      const id = store.getState().createHabit(read30);
      store.getState().archive(id);
      store.getState().toggleGroup('day:build_up');
      store.getState().toggleGroup('day:fixed');
      store.getState().restore(id);
      expect(store.getState().closedGroups).toEqual(['day:fixed']);
      expect(repo.getSetting('home.closedGroups')).toEqual(['day:fixed']);
    });

    /** A repo whose write of the closed groups fails, as a full disk would. */
    const failingGroupsWrite = (repo: ReturnType<typeof setup>['repo']) => {
      const real = repo.setSetting.bind(repo);
      repo.setSetting = (key, value) => {
        if (key === 'home.closedGroups') throw new Error('disk full');
        real(key, value);
      };
    };

    it('a new habit is kept and its group opens even when remembering the group fails', () => {
      const { repo, store } = setup();
      store.getState().toggleGroup('day:build_up');
      failingGroupsWrite(repo);
      const id = store.getState().createHabit(read30);
      expect(Object.keys(store.getState().bundles)).toEqual([id]);
      expect(repo.loadAll()).toHaveLength(1);
      expect(store.getState().closedGroups).toEqual([]);
    });

    it('a restored habit is kept and its group opens even when remembering the group fails', () => {
      const { repo, store } = setup();
      const id = store.getState().createHabit(read30);
      store.getState().archive(id);
      store.getState().toggleGroup('day:build_up');
      failingGroupsWrite(repo);
      store.getState().restore(id);
      const bundle = store.getState().bundles[id];
      expect(bundle.habit.status).toBe('active');
      expect(bundle.decisions.filter((d) => d.type === 'restored')).toHaveLength(1);
      expect(store.getState().closedGroups).toEqual([]);
    });

    it('a failed restore leaves the group closed', () => {
      const { repo, store } = setup();
      const id = store.getState().createHabit(read30);
      store.getState().archive(id);
      store.getState().toggleGroup('day:build_up');
      repo.updateHabitMeta = () => {
        throw new Error('disk full');
      };
      expect(() => store.getState().restore(id)).toThrow('disk full');
      expect(store.getState().closedGroups).toEqual(['day:build_up']);
    });

    describe.each([
      ['complete', 'completed', 'finished', 'archived'],
      ['archive', 'archived', 'archived', 'finished'],
    ] as const)('%s', (action, status, tab, otherTab) => {
      const year = yearGroupKey(tab, 2026);

      it('opens its year on the shelf and leaves every other group closed', () => {
        const { repo, store } = setup();
        const id = store.getState().createHabit(read30);
        const others = ['day:build_up', yearGroupKey(otherTab, 2026), yearGroupKey(tab, 2025)];
        [year, ...others].forEach((key) => store.getState().toggleGroup(key));
        store.getState()[action](id);
        expect(store.getState().closedGroups).toEqual(others);
        expect(repo.getSetting('home.closedGroups')).toEqual(others);
      });

      it('is kept and its year opens even when remembering the year fails', () => {
        const { repo, store } = setup();
        const id = store.getState().createHabit(read30);
        store.getState().toggleGroup(year);
        failingGroupsWrite(repo);
        store.getState()[action](id);
        const bundle = store.getState().bundles[id];
        expect(bundle.habit.status).toBe(status);
        expect(bundle.decisions.map((d) => d.type)).toEqual([status]);
        expect(repo.loadAll()).toEqual([bundle]);
        expect(store.getState().closedGroups).toEqual([]);
      });

      it('leaves its year closed when it fails', () => {
        const { repo, store } = setup();
        const id = store.getState().createHabit(read30);
        store.getState().toggleGroup(year);
        repo.updateHabitMeta = () => {
          throw new Error('disk full');
        };
        expect(() => store.getState()[action](id)).toThrow('disk full');
        expect(store.getState().closedGroups).toEqual([year]);
      });
    });
  });

  it('archives and restores', () => {
    const { store } = setup();
    const id = store.getState().createHabit(read30);
    store.getState().archive(id);
    expect(selectHomeSections(store.getState()).day).not.toContain(id);
    expect(selectArchived(store.getState())).toContain(id);
    store.getState().restore(id);
    expect(selectHomeSections(store.getState()).day).toContain(id);
    expect(selectArchived(store.getState())).not.toContain(id);
  });

  it('completes a habit and deletes one', () => {
    const { store } = setup();
    const id = store.getState().createHabit(read30);
    store.getState().complete(id);
    expect(selectCompleted(store.getState())).toContain(id);
    store.getState().deleteHabit(id);
    expect(store.getState().bundles[id]).toBeUndefined();
  });

  it('updateHabit adds a revision from the current period start and keeps startTarget', () => {
    const { store, clock } = setup();
    const weekly = { ...read30, period: 'week' as const };
    const id = store.getState().createHabit(weekly);
    // Same week as creation: the period start is clamped to the creation day and replaces it.
    store.getState().updateHabit(id, { ...weekly, name: 'Reading', finalGoal: 40 });
    let bundle = store.getState().bundles[id];
    expect(bundle.habit.name).toBe('Reading');
    expect(bundle.revisions).toHaveLength(1);
    expect(bundle.revisions[0].finalGoal).toBe(40);

    clock.set('2026-12-02T09:00:00');
    store.getState().refreshToday();
    store.getState().updateHabit(id, { ...weekly, finalGoal: 50 });
    bundle = store.getState().bundles[id];
    expect(bundle.revisions.map((r) => r.effectiveFrom)).toEqual(['2026-11-26', '2026-11-30']);
    expect(bundle.revisions[1].finalGoal).toBe(50);
  });

  it('an old yes/no habit becomes once, endless when saved', () => {
    const repo = createFakeRepository();
    const id = 'floss';
    repo.createHabit(
      makeHabit({ id, name: 'Floss', kind: 'fixed', measure: 'check', createdOn: '2026-11-01' }),
      makeRevision({
        habitId: id,
        finalGoal: null,
        startPercent: null,
        target: 3,
        finalTotal: 30,
        endless: false,
      }),
      null,
    );
    repo.addLog(makeLog('2026-11-10', 1, id));
    repo.addLog(makeLog('2026-11-11', 1, id));
    const store = createAppStore(repo, makeClock('2026-11-26T09:00:00'));
    store.getState().init();
    const draft = initialDraft(store.getState(), { mode: 'edit', habitId: id });
    expect(draft).toMatchObject({ target: 3, finalTotal: 30, endless: false });
    store.getState().updateHabit(id, draft as HabitDraft);
    const bundle = store.getState().bundles[id];
    expect(bundle.revisions[bundle.revisions.length - 1]).toMatchObject({
      target: 1,
      finalTotal: null,
      endless: true,
    });
    expect(bundle.logs).toHaveLength(2);
  });

  it('stores a valid time for a switched-off reminder left half typed', () => {
    const { store } = setup();
    const off = (time: string) => ({ ...emptyDraft.reminder, enabled: false, time });
    const id = store.getState().createHabit({ ...read30, reminder: off('7:30') });
    expect(store.getState().bundles[id].reminder?.time).toBe(emptyDraft.reminder.time);

    store.getState().updateHabit(id, { ...read30, reminder: off('06:15') });
    expect(store.getState().bundles[id].reminder?.time).toBe('06:15');
    store.getState().updateHabit(id, { ...read30, reminder: off('6:') });
    expect(store.getState().bundles[id].reminder).toMatchObject({
      enabled: false,
      time: emptyDraft.reminder.time,
    });
  });

  it('restartDraft rebuilds the original draft', () => {
    const { store } = setup();
    const id = store.getState().createHabit({
      ...read30,
      reminder: { enabled: true, time: '07:30', daysMask: 0b0111110, whenWhere: 'desk' },
    });
    const draft = store.getState().restartDraft(id);
    expect(draft).toMatchObject({
      name: 'Read',
      kind: 'build_up',
      measure: 'minutes',
      finalGoal: 30,
      startPercent: 20,
      reminder: { enabled: true, time: '07:30', whenWhere: 'desk' },
    });
  });

  describe('restartHabit', () => {
    /** Read, logged Nov 1–16 (one level up, 6 → 12) and completed on Tuesday the 17th. */
    function completed(draft: HabitDraft = read30) {
      const s = setup('2026-11-01T09:00:00');
      const id = s.store.getState().createHabit(draft);
      for (let day = 1; day <= 16; day++) {
        s.clock.set(`2026-11-${String(day).padStart(2, '0')}T09:00:00`);
        s.store.getState().logEntry(id, 30);
      }
      s.clock.set('2026-11-17T09:00:00');
      s.store.getState().refreshToday();
      s.store.getState().complete(id);
      return { ...s, id };
    }

    const goTo = (s: ReturnType<typeof setup>, day: string) => {
      s.clock.set(`${day}T09:00:00`);
      s.store.getState().refreshToday();
    };

    it('restart carries on the same habit', () => {
      const s = completed();
      const { store, repo, id } = s;
      const before = store.getState().bundles[id];
      expect(selectHabitState(store.getState(), id).levelIndex).toBe(1);
      const bestStreak = selectHabitState(store.getState(), id).streak.best;
      expect(bestStreak).toBeGreaterThan(10);
      goTo(s, '2026-11-20');
      store.getState().restartHabit(id, {
        ...read30,
        finalGoal: 50,
        icon: 'dumbbell',
        why: ' Calm ',
        identity: 'I am someone who reads',
        reminder: { enabled: true, time: '07:30', daysMask: 0b0111110, whenWhere: 'desk' },
      });

      expect(Object.keys(store.getState().bundles)).toEqual([id]);
      const bundle = store.getState().bundles[id];
      expect(repo.loadAll()).toEqual([bundle]);
      expect(bundle.habit).toEqual({
        ...before.habit,
        status: 'active',
        icon: 'dumbbell',
        why: 'Calm',
        identity: 'I am someone who reads',
      });
      expect(bundle.logs).toEqual(before.logs);
      expect(bundle.decisions.slice(0, -1)).toEqual(before.decisions);
      expect(bundle.decisions.at(-1)).toMatchObject({
        type: 'restored',
        at: '2026-11-20',
        payload: null,
        seq: 2,
      });
      expect(bundle.revisions.map((r) => [r.effectiveFrom, r.finalGoal, r.startTarget])).toEqual([
        ['2026-11-01', 30, null],
        ['2026-11-20', 50, null],
      ]);
      expect(bundle.reminder).toMatchObject({ enabled: true, time: '07:30', whenWhere: 'desk' });
      const state = selectHabitState(store.getState(), id);
      expect(state).toMatchObject({ levelIndex: 0, currentTarget: 10, startedOn: '2026-11-20' });
      expect(state.current).not.toBeNull();
      expect(state.streak.best).toBe(bestStreak);
      expect(selectCompleted(store.getState())).toEqual([]);
      expect(selectHomeSections(store.getState()).day).toEqual([id]);
    });

    it('keeps the name whatever the draft says', () => {
      const { store, repo, id } = completed();
      store.getState().restartHabit(id, { ...read30, name: 'Something else' });
      expect(store.getState().bundles[id].habit.name).toBe('Read');
      expect(repo.loadAll()[0].habit.name).toBe('Read');
    });

    it('keeps the unit of a count habit, trimmed, as an edit does', () => {
      const count = { ...read30, measure: 'count' as const, unit: 'pages', unitOne: 'page' };
      const { store, id } = completed(count);
      store.getState().restartHabit(id, { ...count, unit: ' sheets ', unitOne: ' ' });
      expect(store.getState().bundles[id].habit).toMatchObject({ unit: 'sheets', unitOne: null });
    });

    it('refuses a habit that is not completed', () => {
      const { store, repo, id } = completed();
      store.getState().restartHabit(id, read30);
      const refused = () => {
        const before = repo.loadAll();
        expect(() => store.getState().restartHabit(id, read30)).toThrow();
        expect(repo.loadAll()).toEqual(before);
      };
      refused(); // Already restarted.
      store.getState().archive(id);
      refused();
      store.getState().deleteHabit(id);
      refused();
      expect(store.getState().bundles).toEqual({});
    });

    it('restarts on the real day after midnight', () => {
      const { store, clock, id } = completed();
      clock.set('2026-11-20T00:05:00'); // The app still holds the 17th.
      store.getState().restartHabit(id, { ...read30, finalGoal: 50 });
      const bundle = store.getState().bundles[id];
      expect(store.getState().today).toBe('2026-11-20');
      expect(bundle.decisions.at(-1)?.at).toBe('2026-11-20');
      expect(bundle.revisions.at(-1)?.effectiveFrom).toBe('2026-11-20');
    });

    it('restarts on the day it was completed', () => {
      const { store, id } = completed();
      store.getState().restartHabit(id, { ...read30, finalGoal: 50 });
      expect(selectHabitState(store.getState(), id)).toMatchObject({
        levelIndex: 0,
        currentTarget: 10,
        startedOn: '2026-11-17',
      });
    });

    it('takes effect from the period start, never before the habit began', () => {
      const { store, clock, id } = completed({ ...read30, period: 'month' });
      clock.set('2026-11-25T09:00:00');
      store.getState().restartHabit(id, { ...read30, period: 'month', finalGoal: 50 });
      // Same month as the creation: the first revision is replaced.
      expect(
        store.getState().bundles[id].revisions.map((r) => [r.effectiveFrom, r.finalGoal]),
      ).toEqual([['2026-11-01', 50]]);
    });

    it('is dated the completion day when the phone clock was moved back', () => {
      const weekly = { ...read30, period: 'week' as const };
      const s = completed(weekly);
      const { store, clock, id } = s;
      clock.set('2026-11-05T09:00:00');
      store.getState().restartHabit(id, { ...weekly, finalGoal: 50 });
      const bundle = store.getState().bundles[id];
      expect(store.getState().today).toBe('2026-11-05');
      expect(bundle.habit.status).toBe('active');
      expect(bundle.decisions.at(-1)).toMatchObject({ type: 'restored', at: '2026-11-17' });
      expect(bundle.revisions.map((r) => r.effectiveFrom)).toEqual(['2026-11-01', '2026-11-16']);

      goTo(s, '2026-11-24');
      const state = selectHabitState(store.getState(), id);
      expect(state.current).not.toBeNull();
      expect(state).toMatchObject({ levelIndex: 0, currentTarget: 10, startedOn: '2026-11-17' });
    });

    it('follows the latest completion when the clock was moved back after a second one', () => {
      const s = completed();
      const { store, clock, id } = s;
      goTo(s, '2026-11-20');
      store.getState().restartHabit(id, read30);
      goTo(s, '2026-11-25');
      store.getState().complete(id);
      clock.set('2026-11-19T09:00:00');
      store.getState().restartHabit(id, read30);
      expect(store.getState().bundles[id].decisions.map((d) => [d.type, d.at])).toEqual([
        ['completed', '2026-11-17'],
        ['restored', '2026-11-20'],
        ['completed', '2026-11-25'],
        ['restored', '2026-11-25'],
      ]);
      goTo(s, '2026-11-26');
      expect(selectHabitState(store.getState(), id).current).not.toBeNull();
    });

    it('opens the group and lets the next finish be celebrated', () => {
      const { store, repo, id } = completed();
      store.getState().acknowledge(id, { levelUpsSeen: 1, finishSeen: true });
      store.getState().toggleGroup('day:build_up');
      store.getState().toggleGroup('day:fixed');
      store.getState().restartHabit(id, read30);
      expect(getAck(store.getState(), id)).toEqual({ levelUpsSeen: 1, finishSeen: false });
      expect(repo.getSetting(`ack.${id}`)).toEqual({ levelUpsSeen: 1, finishSeen: false });
      expect(store.getState().closedGroups).toEqual(['day:fixed']);
    });

    it('writes nothing when the transaction fails', () => {
      const { store, repo, id } = completed();
      store.getState().acknowledge(id, { levelUpsSeen: 1, finishSeen: true });
      store.getState().toggleGroup('day:build_up');
      const bundle = store.getState().bundles[id];
      const written = repo.loadAll();
      // SQLite rolls back; the fake cannot, so it fails before running anything.
      repo.transaction = () => {
        throw new Error('disk full');
      };
      expect(() => store.getState().restartHabit(id, read30)).toThrow('disk full');
      expect(store.getState().bundles[id]).toBe(bundle);
      expect(repo.loadAll()).toEqual(written);
      expect(getAck(store.getState(), id).finishSeen).toBe(true);
      expect(repo.getSetting(`ack.${id}`)).toEqual({ levelUpsSeen: 1, finishSeen: true });
      expect(store.getState().closedGroups).toEqual(['day:build_up']);
      expect(repo.getSetting('home.closedGroups')).toEqual(['day:build_up']);
    });

    it('still restarts when remembering the group or the finish fails', () => {
      const { store, repo, id } = completed();
      store.getState().acknowledge(id, { levelUpsSeen: 1, finishSeen: true });
      store.getState().toggleGroup('day:build_up');
      repo.setSetting = () => {
        throw new Error('disk full');
      };
      store.getState().restartHabit(id, read30);
      const bundle = store.getState().bundles[id];
      expect(bundle.habit.status).toBe('active');
      expect(bundle.decisions.filter((d) => d.type === 'restored')).toHaveLength(1);
      expect(repo.loadAll()).toEqual([bundle]);
      expect(getAck(store.getState(), id).finishSeen).toBe(false);
      expect(store.getState().closedGroups).toEqual([]);
    });

    it('pre-fills the last goal, not the first', () => {
      const s = setup('2026-11-01T09:00:00');
      const { store, clock } = s;
      const id = store.getState().createHabit(read30);
      for (let day = 1; day <= 16; day++) {
        clock.set(`2026-11-${String(day).padStart(2, '0')}T09:00:00`);
        store.getState().logEntry(id, 30);
      }
      goTo(s, '2026-11-17');
      store.getState().updateHabit(id, { ...read30, finalGoal: 60, startPercent: 30 });
      expect(store.getState().bundles[id].revisions.at(-1)?.startTarget).toBe(12);
      store.getState().complete(id);

      const draft = store.getState().restartDraft(id);
      expect(draft).toMatchObject({ name: 'Read', finalGoal: 60, startPercent: 30 });
      expect(draft.startTarget).toBeUndefined();
      expect(initialDraft(store.getState(), { mode: 'restart', fromHabitId: id })).toEqual(draft);

      // With the clock moved back, the goal it ended with still counts.
      goTo(s, '2026-11-05');
      expect(store.getState().restartDraft(id).finalGoal).toBe(60);
    });
  });

  it('persists settings and acknowledgements across init', () => {
    const { store, repo, clock } = setup();
    const id = store.getState().createHabit(read30);
    store.getState().setSetting('currency', 'BRL');
    store.getState().acknowledge(id, { levelUpsSeen: 2, finishSeen: true });
    const next = createAppStore(repo, clock);
    expect(next.getState().ready).toBe(false);
    next.getState().init();
    expect(next.getState().ready).toBe(true);
    expect(next.getState().settings.currency).toBe('BRL');
    expect(getAck(next.getState(), id)).toEqual({ levelUpsSeen: 2, finishSeen: true });
    expect(Object.keys(next.getState().bundles)).toEqual([id]);
  });

  it('logs on the real today when the app resumes on a later day', () => {
    const { store, clock } = setup('2026-11-26T09:00:00');
    const id = store.getState().createHabit(read30);
    clock.set('2026-11-27T08:00:00');
    const entry = store.getState().logEntry(id, 6);
    expect(entry.date).toBe('2026-11-27');
    expect(store.getState().today).toBe('2026-11-27');
  });

  it('chooseLevelUp throws unless the habit is waiting for a finish choice', () => {
    const { store, repo } = setup();
    const id = store.getState().createHabit(read30);
    expect(() => store.getState().chooseLevelUp(id, 60)).toThrow();
    expect(repo.loadAll()[0].revisions).toHaveLength(1);
    expect(store.getState().bundles[id].decisions).toEqual([]);
  });

  it('editLog throws for an unknown log id', () => {
    const { store } = setup();
    const id = store.getState().createHabit(read30);
    expect(() => store.getState().editLog(id, 'nope', 3)).toThrow();
  });

  it('deleteHabit forgets the habit acknowledgement', () => {
    const { store } = setup();
    const id = store.getState().createHabit(read30);
    store.getState().acknowledge(id, { levelUpsSeen: 1, finishSeen: false });
    store.getState().deleteHabit(id);
    expect(store.getState().acks[id]).toBeUndefined();
  });

  it('leaves in-memory state unchanged when a repository write fails', () => {
    const { store, repo } = setup();
    const id = store.getState().createHabit(read30);
    const bundle = store.getState().bundles[id];
    repo.addLog = () => {
      throw new Error('disk full');
    };
    repo.addRevision = () => {
      throw new Error('disk full');
    };
    expect(() => store.getState().logEntry(id, 6)).toThrow('disk full');
    expect(() => store.getState().updateHabit(id, { ...read30, finalGoal: 40 })).toThrow(
      'disk full',
    );
    expect(store.getState().bundles[id]).toBe(bundle);
  });

  it('keeps a same-day re-archive after a restore', () => {
    const { store, clock } = setup('2026-11-16T09:00:00');
    const id = store.getState().createHabit(read30);
    const goTo = (iso: string) => {
      clock.set(iso);
      store.getState().refreshToday();
    };
    store.getState().archive(id);
    goTo('2026-11-17T09:00:00');
    store.getState().restore(id);
    store.getState().archive(id);
    goTo('2026-11-20T09:00:00');
    store.getState().restore(id);
    goTo('2026-11-21T09:00:00');
    expect(store.getState().bundles[id].decisions.map((d) => d.seq)).toEqual([1, 2, 3, 4]);
    const results = selectHabitState(store.getState(), id).periods.map((p) => p.result);
    expect(results.slice(2, 4)).toEqual(['skipped', 'skipped']);
  });

  it.each([0, -3, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects the log value %p without writing',
    (value) => {
      const { store, repo } = setup();
      const id = store.getState().createHabit(read30);
      const entry = store.getState().logEntry(id, 6);
      const removed = store.getState().deleteLog(id, entry.id);
      expect(() => store.getState().logEntry(id, value)).toThrow(RangeError);
      expect(() => store.getState().restoreLog({ ...removed, value })).toThrow(RangeError);
      store.getState().restoreLog(removed);
      expect(() => store.getState().editLog(id, entry.id, value)).toThrow(RangeError);
      expect(repo.loadAll()[0].logs.map((l) => l.value)).toEqual([6]);
      expect(store.getState().bundles[id].logs.map((l) => l.value)).toEqual([6]);
    },
  );

  describe('editLogs', () => {
    function twoLogs() {
      const { store, repo } = setup();
      const id = store.getState().createHabit(read30);
      const a = store.getState().logEntry(id, 6);
      const b = store.getState().logEntry(id, 9);
      return { store, repo, id, a, b };
    }
    const stored = (repo: ReturnType<typeof setup>['repo']) =>
      repo
        .loadAll()[0]
        .logs.map((l) => l.value)
        .sort();

    it('changes several entries at once', () => {
      const { store, repo, id, a, b } = twoLogs();
      store.getState().editLogs(id, [
        { logId: a.id, value: 12 },
        { logId: b.id, value: 15 },
      ]);
      expect(store.getState().bundles[id].logs.map((l) => l.value)).toEqual([12, 15]);
      expect(stored(repo)).toEqual([12, 15]);
    });

    it('writes nothing when any value or entry is refused', () => {
      const { store, repo, id, a, b } = twoLogs();
      expect(() =>
        store.getState().editLogs(id, [
          { logId: a.id, value: 12 },
          { logId: b.id, value: 1441 },
        ]),
      ).toThrow(RangeError);
      expect(() =>
        store.getState().editLogs(id, [
          { logId: a.id, value: 12 },
          { logId: 'nope', value: 3 },
        ]),
      ).toThrow();
      expect(store.getState().bundles[id].logs.map((l) => l.value)).toEqual([6, 9]);
      expect(stored(repo)).toEqual([6, 9]);
    });
  });

  it('rejects a log value above the cap for its measure', () => {
    const { store } = setup();
    const id = store.getState().createHabit(read30);
    expect(() => store.getState().logEntry(id, 1441)).toThrow(RangeError);
    const entry = store.getState().logEntry(id, 1440);
    expect(() => store.getState().editLog(id, entry.id, 1441)).toThrow(RangeError);
    expect(store.getState().bundles[id].logs.map((l) => l.value)).toEqual([1440]);
  });

  describe('editing a habit that has levelled up on its own', () => {
    // Created 15 days ago, every day logged at the final goal: one level up (6 -> 12 min).
    function levelled() {
      const { store, clock } = setup('2026-11-11T09:00:00');
      const id = store.getState().createHabit({ ...read30, startPercent: 20 });
      for (let day = 11; day <= 25; day++) {
        clock.set(`2026-11-${day}T09:00:00`);
        store.getState().logEntry(id, 30);
      }
      clock.set('2026-11-26T09:00:00');
      store.getState().refreshToday();
      expect(selectHabitState(store.getState(), id).currentTarget).toBe(12);
      return { store, id };
    }

    it('continues from the current target when the goal changes', () => {
      const { store, id } = levelled();
      store.getState().updateHabit(id, { ...read30, startPercent: 20, finalGoal: 60 });
      const state = selectHabitState(store.getState(), id);
      expect(state.currentTarget).toBe(12);
      expect(store.getState().bundles[id].revisions.at(-1)?.startTarget).toBe(12);
      // The journey still started at 6, for the finish summary.
      expect(state.startTarget).toBe(6);
    });

    it('leaves the ladder alone when only the name changes', () => {
      const { store, id } = levelled();
      const before = selectHabitState(store.getState(), id);
      store.getState().updateHabit(id, { ...read30, startPercent: 20, name: 'Reading' });
      const after = selectHabitState(store.getState(), id);
      expect(after.levelIndex).toBe(before.levelIndex);
      expect(store.getState().bundles[id].revisions.at(-1)?.startTarget).toBeNull();
    });
  });
});

describe('toggleGroup keys', () => {
  it('closes and opens a shelf year by its key, and Home keys still work beside it', () => {
    const { repo, store } = setup();
    store.getState().toggleGroup(yearGroupKey('finished', 2026));
    store.getState().toggleGroup(groupKey('day', 'build_up'));
    expect(store.getState().closedGroups).toEqual(['finished:2026', 'day:build_up']);
    const next = createAppStore(repo, makeClock('2026-11-26T09:00:00'));
    next.getState().init();
    expect(next.getState().closedGroups).toEqual(['finished:2026', 'day:build_up']);
    next.getState().toggleGroup('finished:2026');
    expect(next.getState().closedGroups).toEqual(['day:build_up']);
  });
});
