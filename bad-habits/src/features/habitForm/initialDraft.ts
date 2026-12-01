import { revisionInEffect } from '@/domain/engine';
import type { HabitDraft } from '@/domain/habitForm';
import { emptyDraft } from '@/domain/habitForm';
import type { Revision } from '@/domain/types';
import { selectHabitState } from '@/state/selectors';
import type { AppState } from '@/state/store';

/**
 * The draft an edit starts from: the habit as it is now, using the revision in effect today. A
 * build-up habit past its first level continues from its current target, so the form shows that
 * instead of a start percent.
 */
function currentDraft(
  restart: HabitDraft,
  revisions: Revision[],
  today: string,
  now: { levelIndex: number; currentTarget: number },
): HabitDraft {
  const inEffect = revisionInEffect(revisions, today);
  const continues = restart.kind === 'build_up' && now.levelIndex > 0;
  return {
    ...restart,
    finalGoal: inEffect.finalGoal ?? undefined,
    startPercent: inEffect.startPercent ?? restart.startPercent,
    startTarget: inEffect.startTarget ?? (continues ? now.currentTarget : undefined),
    baseline: inEffect.baseline ?? undefined,
    limit: inEffect.limit ?? undefined,
    target: inEffect.target ?? undefined,
    endless: inEffect.endless,
    finalTotal: inEffect.finalTotal ?? undefined,
  };
}

/**
 * What the form starts with: blank, a draft shared by link, a finished habit ready to restart, or
 * the habit as it is now.
 */
export function initialDraft(
  state: AppState,
  p:
    | { mode: 'create' }
    | { mode: 'shared'; draft: HabitDraft }
    | { mode: 'edit'; habitId: string }
    | { mode: 'restart'; fromHabitId: string },
): HabitDraft | null {
  if (p.mode === 'create') return emptyDraft;
  if (p.mode === 'shared') return p.draft;
  const id = p.mode === 'edit' ? p.habitId : p.fromHabitId;
  const bundle = state.bundles[id];
  if (!bundle) return null;
  const restart = state.restartDraft(id);
  return p.mode === 'edit'
    ? currentDraft(restart, bundle.revisions, state.today, selectHabitState(state, id))
    : restart;
}
