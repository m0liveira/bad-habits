/** The English rule for one of a unit: drops one trailing "s" ("pages" → "page", "class" stays). */
export function singularOf(unit: string): string {
  const word = unit.trim();
  return /[^s]s$/.test(word) ? word.slice(0, -1) : word;
}

/**
 * The singular a draft starts with: the stored one (trimmed), else the rule's when it is blank,
 * null or missing. The only place with that fallback.
 */
export function draftUnitOne(h: { unit?: string | null; unitOne?: string | null }): string {
  return h.unitOne?.trim() || singularOf(h.unit ?? '');
}
