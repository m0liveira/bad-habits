import { createContext, createElement, useContext, type ReactElement, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { DEFAULT_START_PERCENT, MAX_LOG_VALUE } from '@/domain/constants';
import { periodRangeFor, revisionInEffect } from '@/domain/engine';
import {
  draftToRevisionFields,
  emptyDraft,
  isValidTime,
  LONG_TEXT_MAX_LENGTH,
  type HabitDraft,
} from '@/domain/habitForm';
import { draftUnitOne } from '@/domain/units';
import type {
  Decision,
  DecisionPayload,
  DecisionType,
  Habit,
  HabitStatus,
  ISODate,
  LogEntry,
  Measure,
  Reminder,
  Revision,
  Weekday,
} from '@/domain/types';
import { applyBackup, exportBackup, previousData } from '@/backup/backupService';
import { emptyBackup, type BackupFile } from '@/backup/backupFile';
import type { HabitBundle, Repository } from '@/data/repository';
import { todayISO, type Clock } from '@/lib/clock';
import { uuid } from '@/lib/uuid';
import { CLOSED_GROUPS_KEY, groupKey, yearGroupKey } from './homeGroups';
import { ackKey, type Acknowledgement } from './acknowledgements';
import { autoShownKey } from './recapShown';
import { selectHabitState } from './selectors';

export interface AppSettings {
  currency: 'EUR' | 'USD' | 'GBP' | 'BRL';
  weekStart: Weekday;
  theme: 'system' | 'light' | 'dark';
  eveningCheck: { enabled: boolean; time: string };
}

export const defaultSettings: AppSettings = {
  currency: 'EUR',
  weekStart: 1,
  theme: 'system',
  eveningCheck: { enabled: true, time: '21:30' },
};

export interface AppState {
  ready: boolean;
  today: ISODate;
  bundles: Record<string, HabitBundle>;
  settings: AppSettings;
  /** What has already been shown per habit, keyed by habit id. */
  acks: Record<string, Acknowledgement>;
  /** Groups the person closed, on Home and in Completed (`groupKey`s and `yearGroupKey`s). Device-local: never part of the settings or a backup. */
  closedGroups: readonly string[];
  /**
   * Whether onboarding was finished, skipped or marked seen on this phone. Device-local, like
   * `closedGroups`. Within a run it only goes from false to true: a reload never takes it back.
   */
  onboardingSeen: boolean;
  /**
   * Whether this phone was stored as fresh (`onboarding.seen` false): habits saved since then (a
   * shared habit) do not mark onboarding seen. False when nothing is stored (an install from
   * before onboarding).
   */
  onboardingPending: boolean;
  /** Remembers onboarding as seen. A failed write is logged, not thrown: it counts for this run and is retried next start. */
  markOnboardingSeen(): void;
  /** Stores an unseen phone as fresh (`onboarding.seen` false); never over seen. A failed write is logged, not thrown. */
  markOnboardingPending(): void;
  /** How often `applyBackup` has replaced the data in this run: text typed before it is out of date. */
  replacements: number;
  /** Closes a group (a Home `groupKey` or a shelf `yearGroupKey`), or opens it when it is closed. */
  toggleGroup(key: string): void;
  init(): void;
  refreshToday(): void;
  createHabit(draft: HabitDraft): string;
  updateHabit(id: string, draft: HabitDraft): void;
  /** logEntry, editLog and restoreLog throw a RangeError unless the value is a positive integer within MAX_LOG_VALUE. */
  logEntry(habitId: string, value: number, date?: ISODate): LogEntry;
  editLog(habitId: string, logId: string, value: number): void;
  /** Changes several entries or none: every value is checked first and the writes share one transaction. */
  editLogs(habitId: string, edits: readonly { logId: string; value: number }[]): void;
  deleteLog(habitId: string, logId: string): LogEntry;
  restoreLog(entry: LogEntry): void;
  chooseLevelUp(habitId: string, newFinalGoalOrTotal: number): void;
  keepGuarding(habitId: string): void;
  complete(habitId: string): void;
  archive(habitId: string): void;
  restore(habitId: string): void;
  deleteHabit(habitId: string): void;
  /** What the restart form starts from: the habit as it is, with the goal it ended with. */
  restartDraft(habitId: string): HabitDraft;
  /**
   * Starts a completed habit again as a new journey in the same habit: history and name are kept,
   * the goal, the other editable fields and the reminder come from the draft. Throws, writing
   * nothing, unless the habit is completed.
   */
  restartHabit(habitId: string, draft: HabitDraft): void;
  setSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): void;
  acknowledge(habitId: string, ack: Acknowledgement): void;
  /** The review of `year` was shown in its season: it no longer opens by itself. */
  markRecapShown(year: number): void;
  /** Opens the share sheet with a backup of everything. */
  exportBackup(): Promise<void>;
  /**
   * Replaces all data with the backup (safety copy first), then reloads everything. A backup with
   * habits marks onboarding seen: someone moving phones knows the app. `savedPrevious` is false
   * when no safety copy was written: the phone had no habits or only mockup ones, or the copy
   * itself was restored over mixed data.
   */
  applyBackup(
    file: BackupFile,
    opts?: { restoringPrevious?: boolean },
  ): Promise<{ savedPrevious: boolean }>;
  /** The safety copy behind Restore previous data, or null when there is none to restore. */
  previousData(): Promise<{ exportedAt: string; file: BackupFile } | null>;
  /** Deletes habits and history and resets the settings, through `applyBackup`. */
  deleteAllData(): Promise<{ savedPrevious: boolean }>;
}

const SETTING_KEYS = Object.keys(defaultSettings) as (keyof AppSettings)[];

/** Device setting: onboarding was seen on this phone (in `DEVICE_SETTING_KEYS`, so never in a backup). */
export const ONBOARDING_SEEN_KEY = 'onboarding.seen';

/** A stored value that is not a list of strings counts as nothing closed. */
function validClosedGroups(stored: unknown): string[] {
  return Array.isArray(stored) && stored.every((x) => typeof x === 'string')
    ? (stored as string[])
    : [];
}

/** Log values are whole storage units (minutes, counts, cents) above zero and within the cap. */
function assertLogValue(value: number, measure: Measure): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new RangeError(`A log value must be a positive integer, got ${value}`);
  }
  if (value > MAX_LOG_VALUE[measure]) {
    throw new RangeError(`A ${measure} log value can be at most ${MAX_LOG_VALUE[measure]}`);
  }
}

const byDate = (a: LogEntry, b: LogEntry): number =>
  a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);

export function createAppStore(repo: Repository, clock: Clock): StoreApi<AppState> {
  return createStore<AppState>()((set, get) => {
    const bundleOf = (habitId: string): HabitBundle => {
      const bundle = get().bundles[habitId];
      if (!bundle) throw new Error(`Unknown habit: ${habitId}`);
      return bundle;
    };

    /** Replaces one bundle with a new object so memoized selectors recompute. */
    const putBundle = (bundle: HabitBundle): void =>
      set((s) => ({ bundles: { ...s.bundles, [bundle.habit.id]: bundle } }));

    const revisionToday = (bundle: HabitBundle): Revision =>
      revisionInEffect(bundle.revisions, get().today);

    const withRevision = (revisions: Revision[], revision: Revision): Revision[] =>
      [...revisions.filter((r) => r.effectiveFrom !== revision.effectiveFrom), revision].sort(
        (a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom),
      );

    /** Start of the period holding `date`, never earlier than the day the habit began. */
    const periodStart = (habit: Habit, date: ISODate): ISODate => {
      const start = periodRangeFor(date, habit.period, habit.weekStart).start;
      return start < habit.createdOn ? habit.createdOn : start;
    };

    const currentPeriodStart = (habit: Habit): ISODate => periodStart(habit, get().today);

    /**
     * The day a restart counts from: today, or the latest completion when the phone's clock was
     * moved back before it. Decisions replay by date, so an earlier one would never end it.
     */
    const restartDay = (bundle: HabitBundle): ISODate =>
      bundle.decisions
        .filter((d) => d.type === 'completed')
        .reduce((day, d) => (d.at > day ? d.at : day), get().today);

    /** Only a count habit keeps a unit, trimmed. */
    const unitFor = (measure: Measure, draft: HabitDraft): string | null =>
      measure === 'count' ? draft.unit.trim() : null;

    /** Only a count habit keeps a singular, trimmed; a blank one is left to the rule. */
    const unitOneFor = (measure: Measure, draft: HabitDraft): string | null =>
      measure === 'count' ? draft.unitOne.trim() || null : null;

    /** What the form can change on an existing habit, besides its name. */
    const metaFromDraft = (habit: Habit, draft: HabitDraft) => ({
      icon: draft.icon,
      unit: unitFor(habit.measure, draft),
      unitOne: unitOneFor(habit.measure, draft),
      why: draft.why.trim() || null,
      identity: draft.identity.trim() || null,
    });

    /** A switched-off reminder may hold a half-typed time; it is stored as the default instead. */
    const reminderFromDraft = (habitId: string, draft: HabitDraft): Reminder => {
      const whenWhere = draft.reminder.whenWhere.trim();
      return {
        habitId,
        enabled: draft.reminder.enabled,
        time: isValidTime(draft.reminder.time) ? draft.reminder.time : emptyDraft.reminder.time,
        daysMask: draft.reminder.daysMask,
        // The form refuses an over-long one while the reminder is on; a hidden one is dropped.
        whenWhere: whenWhere && whenWhere.length <= LONG_TEXT_MAX_LENGTH ? whenWhere : null,
      };
    };

    const decisionOf = (
      habitId: string,
      type: DecisionType,
      payload: DecisionPayload = null,
      at: ISODate = get().today,
    ): Decision => ({
      id: uuid(),
      habitId,
      type,
      at,
      payload,
      seq: bundleOf(habitId).decisions.reduce((max, d) => Math.max(max, d.seq), 0) + 1,
    });

    const setStatus = (habitId: string, status: HabitStatus, type: DecisionType): void => {
      const bundle = bundleOf(habitId);
      const decision = decisionOf(habitId, type);
      repo.transaction(() => {
        repo.addDecision(decision);
        repo.updateHabitMeta(habitId, { status });
      });
      putBundle({
        ...bundle,
        habit: { ...bundle.habit, status },
        decisions: [...bundle.decisions, decision],
      });
    };

    /** Lets the habit's next finish be celebrated. Call it after the habit write succeeded. */
    const forgetFinishSeen = (habitId: string): void => {
      const ack = get().acks[habitId];
      if (!ack?.finishSeen) return;
      const next = { ...ack, finishSeen: false };
      set((s) => ({ acks: { ...s.acks, [habitId]: next } }));
      try {
        repo.setSetting(ackKey(habitId), next);
      } catch {
        // Only a display nicety, as below: at worst the next finish is not shown by itself.
      }
    };

    /** Opens a group if it is closed. Call it after the habit write succeeded. */
    const reopenGroup = (key: string): void => {
      const closed = get().closedGroups;
      if (!closed.includes(key)) return;
      const next = closed.filter((k) => k !== key);
      set({ closedGroups: next });
      try {
        repo.setSetting(CLOSED_GROUPS_KEY, next);
      } catch {
        // Only a display nicety: the habit is already saved, so a failed write must not fail the
        // save (a retry would duplicate it). At worst the group is closed again at the next launch.
      }
    };

    /** Opens the habit's group on Home. */
    const reopenGroupOf = (habit: Habit): void => reopenGroup(groupKey(habit.period, habit.kind));

    /** Opens the year on the Completed shelf that a habit put there today lands in. */
    const reopenShelfYear = (tab: 'finished' | 'archived'): void =>
      reopenGroup(yearGroupKey(tab, Number(get().today.slice(0, 4))));

    return {
      ready: false,
      today: todayISO(clock.now()),
      bundles: {},
      settings: defaultSettings,
      acks: {},
      closedGroups: [],
      onboardingSeen: false,
      onboardingPending: false,
      replacements: 0,

      toggleGroup(key) {
        const closed = get().closedGroups;
        const next = closed.includes(key) ? closed.filter((k) => k !== key) : [...closed, key];
        repo.setSetting(CLOSED_GROUPS_KEY, next);
        set({ closedGroups: next });
      },

      init() {
        const bundles: Record<string, HabitBundle> = {};
        const acks: Record<string, Acknowledgement> = {};
        for (const bundle of repo.loadAll()) {
          bundles[bundle.habit.id] = bundle;
          const ack = repo.getSetting<Acknowledgement>(ackKey(bundle.habit.id));
          if (ack) acks[bundle.habit.id] = ack;
        }
        const settings: AppSettings = { ...defaultSettings };
        for (const key of SETTING_KEYS) {
          const stored = repo.getSetting<AppSettings[typeof key]>(`settings.${key}`);
          if (stored !== undefined) (settings as unknown as Record<string, unknown>)[key] = stored;
        }
        const closedGroups = validClosedGroups(repo.getSetting<unknown>(CLOSED_GROUPS_KEY));
        const storedSeen = repo.getSetting<unknown>(ONBOARDING_SEEN_KEY);
        // A write that failed earlier in this run still counts: seen never goes back to false.
        const onboardingSeen = get().onboardingSeen || storedSeen === true;
        const onboardingPending = get().onboardingPending || storedSeen === false;
        set({
          bundles,
          acks,
          settings,
          closedGroups,
          onboardingSeen,
          onboardingPending,
          today: todayISO(clock.now()),
          ready: true,
        });
      },

      markOnboardingSeen() {
        set({ onboardingSeen: true });
        try {
          repo.setSetting(ONBOARDING_SEEN_KEY, true);
        } catch (e) {
          console.warn('Could not remember that onboarding was seen; trying again next start.', e);
        }
      },

      markOnboardingPending() {
        if (get().onboardingSeen || get().onboardingPending) return;
        set({ onboardingPending: true });
        try {
          repo.setSetting(ONBOARDING_SEEN_KEY, false);
        } catch (e) {
          console.warn(
            'Could not remember that onboarding is still to show; trying again next start.',
            e,
          );
        }
      },

      refreshToday() {
        const today = todayISO(clock.now());
        if (today !== get().today) set({ today });
      },

      createHabit(draft) {
        const { today, settings, bundles } = get();
        const id = uuid();
        const sortOrder =
          Object.values(bundles).reduce((max, b) => Math.max(max, b.habit.sortOrder), -1) + 1;
        const habit: Habit = {
          id,
          name: draft.name.trim(),
          icon: draft.icon,
          unit: unitFor(draft.measure, draft),
          unitOne: unitOneFor(draft.measure, draft),
          kind: draft.kind,
          measure: draft.measure,
          period: draft.period,
          weekStart: settings.weekStart,
          why: draft.why.trim() || null,
          identity: draft.identity.trim() || null,
          createdOn: today,
          status: 'active',
          sortOrder,
        };
        const revision: Revision = {
          id: uuid(),
          habitId: id,
          effectiveFrom: today,
          startTarget: null,
          ...draftToRevisionFields(draft),
        };
        const reminder = reminderFromDraft(id, draft);
        repo.createHabit(habit, revision, reminder);
        putBundle({ habit, revisions: [revision], logs: [], decisions: [], reminder });
        reopenGroupOf(habit);
        return id;
      },

      updateHabit(id, draft) {
        const bundle = bundleOf(id);
        const patch = { name: draft.name.trim(), ...metaFromDraft(bundle.habit, draft) };
        const inEffect = revisionToday(bundle);
        const fields = draftToRevisionFields(draft);
        const now = selectHabitState(get(), id);
        // Past its first level, a new goal continues from today's target (as after a Level up on
        // the finish screen) instead of rebuilding the ladder from the start percent.
        const continues =
          draft.kind === 'build_up' &&
          inEffect.startTarget === null &&
          now.levelIndex > 0 &&
          fields.finalGoal !== inEffect.finalGoal;
        const revision: Revision = {
          id: uuid(),
          habitId: id,
          effectiveFrom: currentPeriodStart(bundle.habit),
          startTarget: continues ? now.currentTarget : inEffect.startTarget,
          ...fields,
        };
        const reminder = reminderFromDraft(id, draft);
        repo.transaction(() => {
          repo.updateHabitMeta(id, patch);
          repo.addRevision(revision);
          repo.upsertReminder(reminder);
        });
        putBundle({
          ...bundle,
          habit: { ...bundle.habit, ...patch },
          revisions: withRevision(bundle.revisions, revision),
          reminder,
        });
      },

      logEntry(habitId, value, date) {
        // A resumed app may still hold yesterday; log on the real today.
        get().refreshToday();
        const bundle = get().bundles[habitId];
        if (!bundle) throw new RangeError(`Unknown habit: ${habitId}`);
        assertLogValue(value, bundle.habit.measure);
        const on = date ?? get().today;
        if (on < bundle.habit.createdOn || on > get().today) {
          throw new RangeError(`Cannot log on ${on}`);
        }
        const entry: LogEntry = {
          id: uuid(),
          habitId,
          date: on,
          value,
          createdAt: clock.now().toISOString(),
        };
        repo.addLog(entry);
        putBundle({ ...bundle, logs: [...bundle.logs, entry].sort(byDate) });
        return entry;
      },

      editLog(habitId, logId, value) {
        const bundle = bundleOf(habitId);
        assertLogValue(value, bundle.habit.measure);
        if (!bundle.logs.some((l) => l.id === logId)) throw new Error(`Unknown log: ${logId}`);
        repo.updateLog(logId, value);
        putBundle({
          ...bundle,
          logs: bundle.logs.map((l) => (l.id === logId ? { ...l, value } : l)),
        });
      },

      editLogs(habitId, edits) {
        const bundle = bundleOf(habitId);
        // Check every edit before the first write; the writes then share one transaction.
        for (const { logId, value } of edits) {
          assertLogValue(value, bundle.habit.measure);
          if (!bundle.logs.some((l) => l.id === logId)) throw new Error(`Unknown log: ${logId}`);
        }
        repo.transaction(() => {
          for (const { logId, value } of edits) repo.updateLog(logId, value);
        });
        const values = new Map(edits.map((e) => [e.logId, e.value]));
        putBundle({
          ...bundle,
          logs: bundle.logs.map((l) => (values.has(l.id) ? { ...l, value: values.get(l.id)! } : l)),
        });
      },

      deleteLog(habitId, logId) {
        const bundle = bundleOf(habitId);
        const entry = bundle.logs.find((l) => l.id === logId);
        if (!entry) throw new Error(`Unknown log: ${logId}`);
        repo.deleteLog(logId);
        putBundle({ ...bundle, logs: bundle.logs.filter((l) => l.id !== logId) });
        return entry;
      },

      restoreLog(entry) {
        const bundle = bundleOf(entry.habitId);
        assertLogValue(entry.value, bundle.habit.measure);
        repo.addLog(entry);
        putBundle({ ...bundle, logs: [...bundle.logs, entry].sort(byDate) });
      },

      chooseLevelUp(habitId, value) {
        const bundle = bundleOf(habitId);
        const { habit } = bundle;
        if (habit.kind === 'cut_down') throw new Error('Cut-down habits have no level-up goal');
        if (!selectHabitState(get(), habitId).awaitingFinishChoice) {
          throw new Error('Level up is only offered once a habit has finished');
        }
        const inEffect = revisionToday(bundle);
        const fixed = habit.kind === 'fixed';
        const revision: Revision = fixed
          ? {
              ...inEffect,
              id: uuid(),
              effectiveFrom: currentPeriodStart(habit),
              finalTotal: value,
              endless: false,
            }
          : {
              ...inEffect,
              id: uuid(),
              effectiveFrom: currentPeriodStart(habit),
              finalGoal: value,
              startTarget: selectHabitState(get(), habitId).currentTarget,
            };
        const decision = decisionOf(
          habitId,
          'level_up_goal',
          fixed ? { newFinalTotal: value } : { newFinalGoal: value },
        );
        repo.transaction(() => {
          repo.addDecision(decision);
          repo.addRevision(revision);
        });
        putBundle({
          ...bundle,
          revisions: withRevision(bundle.revisions, revision),
          decisions: [...bundle.decisions, decision],
        });
      },

      keepGuarding(habitId) {
        const bundle = bundleOf(habitId);
        const decision = decisionOf(habitId, 'keep_guarding');
        repo.addDecision(decision);
        putBundle({ ...bundle, decisions: [...bundle.decisions, decision] });
      },

      complete(habitId) {
        setStatus(habitId, 'completed', 'completed');
        reopenShelfYear('finished');
      },
      archive(habitId) {
        setStatus(habitId, 'archived', 'archived');
        reopenShelfYear('archived');
      },
      restore(habitId) {
        setStatus(habitId, 'active', 'restored');
        reopenGroupOf(bundleOf(habitId).habit);
      },

      deleteHabit(habitId) {
        repo.deleteHabit(habitId);
        set((s) => {
          const bundles = { ...s.bundles };
          delete bundles[habitId];
          const acks = { ...s.acks };
          delete acks[habitId];
          return { bundles, acks };
        });
      },

      restartDraft(habitId) {
        const bundle = bundleOf(habitId);
        const { habit, reminder } = bundle;
        const last = revisionInEffect(bundle.revisions, restartDay(bundle));
        // Without its startTarget: a restart begins at the start percent, not at a carried-over level.
        return {
          name: habit.name,
          icon: habit.icon,
          unit: habit.unit ?? '',
          unitOne: draftUnitOne(habit),
          why: habit.why ?? '',
          identity: habit.identity ?? '',
          kind: habit.kind,
          measure: habit.measure,
          period: habit.period,
          finalGoal: last.finalGoal ?? undefined,
          startPercent: last.startPercent ?? DEFAULT_START_PERCENT,
          baseline: last.baseline ?? undefined,
          limit: last.limit ?? undefined,
          target: last.target ?? undefined,
          endless: last.endless,
          finalTotal: last.finalTotal ?? undefined,
          reminder: reminder
            ? {
                enabled: reminder.enabled,
                time: reminder.time,
                daysMask: reminder.daysMask,
                whenWhere: reminder.whenWhere ?? '',
              }
            : emptyDraft.reminder,
        };
      },

      restartHabit(habitId, draft) {
        // A resumed app may still hold yesterday; restart on the real today.
        get().refreshToday();
        const bundle = bundleOf(habitId);
        const { habit } = bundle;
        if (habit.status !== 'completed') throw new Error(`Not a completed habit: ${habitId}`);
        const day = restartDay(bundle);
        const decision = decisionOf(habitId, 'restored', null, day);
        const revision: Revision = {
          id: uuid(),
          habitId,
          effectiveFrom: periodStart(habit, day),
          startTarget: null,
          ...draftToRevisionFields(draft),
        };
        const patch = { status: 'active' as const, ...metaFromDraft(habit, draft) };
        const reminder = reminderFromDraft(habitId, draft);
        repo.transaction(() => {
          repo.addDecision(decision);
          repo.updateHabitMeta(habitId, patch);
          repo.addRevision(revision);
          repo.upsertReminder(reminder);
        });
        const restarted = { ...habit, ...patch };
        putBundle({
          ...bundle,
          habit: restarted,
          revisions: withRevision(bundle.revisions, revision),
          decisions: [...bundle.decisions, decision],
          reminder,
        });
        forgetFinishSeen(habitId);
        reopenGroupOf(restarted);
      },

      setSetting(key, value) {
        repo.setSetting(`settings.${key}`, value);
        set((s) => ({ settings: { ...s.settings, [key]: value } }));
      },

      acknowledge(habitId, ack) {
        repo.setSetting(ackKey(habitId), ack);
        set((s) => ({ acks: { ...s.acks, [habitId]: ack } }));
      },

      markRecapShown(year) {
        repo.setSetting(autoShownKey(year), true);
      },

      exportBackup: () => exportBackup(repo, clock.now()),

      previousData: () => previousData(repo),

      async applyBackup(file, opts) {
        const result = await applyBackup(repo, file, clock.now(), opts);
        get().init();
        if (file.data.habits.length > 0 && !get().onboardingSeen) get().markOnboardingSeen();
        // After the reload, so a field that starts over reads the new settings.
        set((s) => ({ replacements: s.replacements + 1 }));
        return result;
      },

      deleteAllData: () => get().applyBackup(emptyBackup(clock.now())),
    };
  });
}

const StoreContext = createContext<StoreApi<AppState> | null>(null);

export function StoreProvider(props: {
  store: StoreApi<AppState>;
  children: ReactNode;
}): ReactElement {
  return createElement(StoreContext.Provider, { value: props.store }, props.children);
}

export function useStoreApi(): StoreApi<AppState> {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useAppStore must be used inside a StoreProvider');
  return store;
}

/** Like useStoreApi, but returns null outside a StoreProvider. */
export function useOptionalStoreApi(): StoreApi<AppState> | null {
  return useContext(StoreContext);
}

export function useAppStore<T>(selector: (s: AppState) => T): T {
  return useStore(useStoreApi(), selector);
}
