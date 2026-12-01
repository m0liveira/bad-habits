import { groupKey } from '../homeGroups';

describe('groupKey', () => {
  it('names a group by its tab and kind', () => {
    expect(groupKey('week', 'build_up')).toBe('week:build_up');
    expect(groupKey('day', 'cut_down')).toBe('day:cut_down');
  });
});
