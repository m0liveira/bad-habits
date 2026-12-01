import type { Kind, Period } from '@/domain/types';

/** The id a closed group is remembered by: its tab and its kind, as in `week:build_up`. */
export function groupKey(period: Period, kind: Kind): string {
  return `${period}:${kind}`;
}

/** The kind headings inside a Home tab, top to bottom. */
const KIND_ORDER: Kind[] = ['build_up', 'cut_down', 'fixed'];

/**
 * A tab's habits under their kind headings: Build up, Cut down, Fixed, only the kinds present.
 * Within a kind, unmet habits come first and met ones sink below, each keeping the given order.
 */
export function groupHomeTab(
  ids: string[],
  kinds: Record<string, Kind>,
  met: Record<string, boolean>,
): { kind: Kind; ids: string[] }[] {
  return KIND_ORDER.map((kind) => {
    const ofKind = ids.filter((id) => kinds[id] === kind);
    return {
      kind,
      ids: [...ofKind.filter((id) => !met[id]), ...ofKind.filter((id) => met[id])],
    };
  }).filter((group) => group.ids.length > 0);
}

/** The tab's met count ("1/3"). Cut-down habits are never met, so they are left out. */
export function tabCount(
  ids: string[],
  kinds: Record<string, Kind>,
  met: Record<string, boolean>,
): string | undefined {
  const counted = ids.filter((id) => kinds[id] !== 'cut_down');
  if (counted.length === 0) return undefined;
  return `${counted.filter((id) => met[id]).length}/${counted.length}`;
}
