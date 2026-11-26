import { compareISO } from './periods';
import type { ISODate, Revision } from '../types';

/**
 * The revision in effect on `date`: the newest one that has started by then, or the earliest
 * one when none has. Equal start dates resolve to the later one in the list.
 */
export function revisionInEffect(revisions: Revision[], date: ISODate): Revision {
  let found: Revision | undefined;
  let earliest: Revision | undefined;
  for (const r of revisions) {
    if (!earliest || compareISO(r.effectiveFrom, earliest.effectiveFrom) < 0) earliest = r;
    const started = compareISO(r.effectiveFrom, date) <= 0;
    if (started && (!found || compareISO(r.effectiveFrom, found.effectiveFrom) >= 0)) found = r;
  }
  if (!earliest) throw new Error('A habit needs at least one revision');
  return found ?? earliest;
}
