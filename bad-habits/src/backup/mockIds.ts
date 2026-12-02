/** Starts the id of every mockup habit; a habit the person makes has a plain uuid. */
export const MOCK_ID_PREFIX = 'mock-';

export type DataKind = 'empty' | 'real' | 'mock' | 'mixed';

/** What a phone with these habits holds: nothing, the person's data, mockup data, or both. */
export function dataKind(habitIds: Iterable<string>): DataKind {
  let real = false;
  let mock = false;
  for (const id of habitIds) {
    if (id.startsWith(MOCK_ID_PREFIX)) mock = true;
    else real = true;
  }
  if (mock) return real ? 'mixed' : 'mock';
  return real ? 'real' : 'empty';
}
