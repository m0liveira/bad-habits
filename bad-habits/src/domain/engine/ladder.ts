import { DEFAULT_START_PERCENT, ROUNDING_UNIT, STEP_RATIO } from '../constants';
import type { Kind, Measure, Revision } from '../types';

const EPSILON = 1e-9;
const CUT_DOWN_STEPS = 5;

function nearestUnit(value: number, measure: Measure): number {
  const unit = ROUNDING_UNIT[measure];
  return Math.round(value / unit + EPSILON) * unit;
}

/** Round to the nearest rounding unit; positive values never drop below one unit. */
export function roundForMeasure(value: number, measure: Measure): number {
  const rounded = nearestUnit(value, measure);
  return value > 0 ? Math.max(rounded, ROUNDING_UNIT[measure]) : rounded;
}

function pushDistinct(levels: number[], value: number): void {
  if (levels[levels.length - 1] !== value) levels.push(value);
}

export function buildUpLadder(startTarget: number, finalGoal: number, measure: Measure): number[] {
  // No positive step to climb with: the goal is the only level (and the loop below can't run away).
  if (finalGoal <= 0 || startTarget >= finalGoal) return [finalGoal];
  const start = Math.max(startTarget, 0);
  const step = STEP_RATIO * finalGoal;
  const levels: number[] = [];
  for (let i = 0; start + i * step < finalGoal - EPSILON; i++) {
    pushDistinct(levels, Math.min(roundForMeasure(start + i * step, measure), finalGoal));
  }
  pushDistinct(levels, finalGoal);
  return levels;
}

export function cutDownLadder(baseline: number, limit: number, measure: Measure): number[] {
  if (baseline <= limit) return [limit];
  const step = STEP_RATIO * (baseline - limit);
  const levels: number[] = [];
  for (let i = 1; i <= CUT_DOWN_STEPS; i++) {
    const value = Math.max(nearestUnit(baseline - i * step, measure), limit);
    if (value < baseline) pushDistinct(levels, value);
  }
  pushDistinct(levels, limit);
  return levels;
}

function required(value: number | null, field: string): number {
  if (value === null) throw new Error(`Revision is missing ${field}`);
  return value;
}

export function ladderFor(kind: Kind, measure: Measure, revision: Revision): number[] {
  switch (kind) {
    case 'fixed':
      return [required(revision.target, 'target')];
    case 'cut_down':
      return cutDownLadder(
        required(revision.baseline, 'baseline'),
        required(revision.limit, 'limit'),
        measure,
      );
    case 'build_up': {
      const finalGoal = required(revision.finalGoal, 'finalGoal');
      const start =
        revision.startTarget ??
        ((revision.startPercent ?? DEFAULT_START_PERCENT) * finalGoal) / 100;
      return buildUpLadder(start, finalGoal, measure);
    }
  }
}
