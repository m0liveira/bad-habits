import { revisionInEffect } from '@/domain/engine';
import type { HabitDraft } from '@/domain/habitForm';
import { emptyDraft } from '@/domain/habitForm';
import type { Revision } from '@/domain/types';
import type { AppState } from '@/state/store';

/** The draft an edit starts from: the habit as it is now, using the revision in effect today. */
function currentDraft(restart: HabitDraft, revisions: Revision[], today: string): HabitDraft {
  const inEffect = revisionInEffect(revisions, today);
  return {
    ...restart,
    finalGoal: inEffect.finalGoal ?? undefined,
    startPercent: inEffect.startPercent ?? restart.startPercent,
    startTarget: inEffect.startTarget ?? undefined,
    baseline: inEffect.baseline ?? undefined,
    limit: inEffect.limit ?? undefined,
    target: inEffect.target ?? undefined,
    endless: inEffect.endless,
    finalTotal: inEffect.finalTotal ?? undefined,
  };
}

/** What the form starts with: blank, a restart of a finished habit, or the habit as it is now. */
export function initialDraft(
  state: AppState,
  p:
    | { mode: 'create' }
    | { mode: 'edit'; habitId: string }
    | { mode: 'restart'; fromHabitId: string },
): HabitDraft | null {
  if (p.mode === 'create') return emptyDraft;
  const id = p.mode === 'edit' ? p.habitId : p.fromHabitId;
  const bundle = state.bundles[id];
  if (!bundle) return null;
  const restart = state.restartDraft(id);
  return p.mode === 'edit' ? currentDraft(restart, bundle.revisions, state.today) : restart;
}
