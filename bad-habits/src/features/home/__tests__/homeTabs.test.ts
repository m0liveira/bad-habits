import { groupHomeTab, groupKey, tabCount } from '../homeTabs';

describe('groupKey', () => {
  it('names a group by its tab and kind', () => {
    expect(groupKey('week', 'build_up')).toBe('week:build_up');
    expect(groupKey('day', 'cut_down')).toBe('day:cut_down');
  });
});

describe('groupHomeTab', () => {
  it('groups by kind in a fixed order with met habits last', () => {
    expect(
      groupHomeTab(
        ['r', 'd', 's', 'p'],
        { r: 'build_up', d: 'cut_down', s: 'fixed', p: 'build_up' },
        { r: true, p: false, d: false, s: false },
      ),
    ).toEqual([
      { kind: 'build_up', ids: ['p', 'r'] },
      { kind: 'cut_down', ids: ['d'] },
      { kind: 'fixed', ids: ['s'] },
    ]);
  });

  it('keeps the given order within the met and unmet groups and leaves out absent kinds', () => {
    expect(
      groupHomeTab(
        ['a', 'b', 'c', 'd'],
        { a: 'fixed', b: 'fixed', c: 'fixed', d: 'fixed' },
        { a: true, b: false, c: true, d: false },
      ),
    ).toEqual([{ kind: 'fixed', ids: ['b', 'd', 'a', 'c'] }]);
    expect(groupHomeTab([], {}, {})).toEqual([]);
  });
});

describe('tabCount', () => {
  it('counts met habits without cut-down', () => {
    expect(tabCount(['r', 'd'], { r: 'build_up', d: 'cut_down' }, { r: true, d: false })).toBe(
      '1/1',
    );
  });

  it('is undefined when no habit counts', () => {
    expect(tabCount(['d'], { d: 'cut_down' }, { d: false })).toBeUndefined();
    expect(tabCount([], {}, {})).toBeUndefined();
  });
});
