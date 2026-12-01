import { dataKind, MOCK_ID_PREFIX } from '../mockIds';

const mock = (name: string): string => `${MOCK_ID_PREFIX}${name}`;

it('uses a recognisable prefix', () => {
  expect(MOCK_ID_PREFIX).toBe('mock-');
});

it('is empty without habits', () => {
  expect(dataKind([])).toBe('empty');
});

it('is real when no habit is a mockup', () => {
  expect(dataKind(['a', 'b'])).toBe('real');
});

it('is mock when every habit is a mockup', () => {
  expect(dataKind([mock('a'), mock('b')])).toBe('mock');
});

it('is mixed when some are, in any order', () => {
  expect(dataKind([mock('a'), 'b'])).toBe('mixed');
  expect(dataKind(['b', mock('a')])).toBe('mixed');
});

it('counts an id that only contains the prefix further in as real', () => {
  expect(dataKind(['my-mock-habit'])).toBe('real');
});

it('reads any iterable of ids', () => {
  expect(dataKind(new Set([mock('a')]))).toBe('mock');
});
