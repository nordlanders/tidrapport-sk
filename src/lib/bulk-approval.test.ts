import { describe, expect, it } from 'vitest';
import { chunk, entryIdsForSelectedWeeks, filterWeeksByUser, pruneSelection } from './bulk-approval';

const groups = [
  { userId: 'anna', weekStart: '2026-12-07', items: [{ id: 'a1' }, { id: 'a2' }] },
  { userId: 'bo', weekStart: '2026-12-07', items: [{ id: 'b1' }] },
  { userId: 'anna', weekStart: '2026-12-14', items: [{ id: 'a3' }] },
];

describe('bulk approval selection', () => {
  it('approves only the entries of the selected weeks', () => {
    const selected = new Set(['anna::2026-12-07', 'anna::2026-12-14']);
    expect(entryIdsForSelectedWeeks(groups, selected)).toEqual(['a1', 'a2', 'a3']);
  });
  it('approves nothing when no week is selected', () => {
    expect(entryIdsForSelectedWeeks(groups, new Set())).toEqual([]);
  });
  it('ignores a selected week that is no longer waiting', () => {
    const selected = new Set(['bo::2026-12-07', 'cia::2026-12-07']);
    expect(entryIdsForSelectedWeeks(groups, selected)).toEqual(['b1']);
    expect([...pruneSelection(groups, selected)]).toEqual(['bo::2026-12-07']);
  });
  it('splits long id lists into batches', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  const users = {
    anna: { full_name: 'Anna Åberg', email: 'anna.aberg@example.se' },
    bo: { full_name: null, email: 'bo.ek@example.se' },
  };
  it('finds a user by name or e-mail regardless of case', () => {
    expect(filterWeeksByUser(groups, users, 'ÅBERG anna').map((g) => g.userId)).toEqual(['anna', 'anna']);
    expect(filterWeeksByUser(groups, users, 'bo.ek').map((g) => g.userId)).toEqual(['bo']);
  });
  it('keeps every week when the search is empty and none when nobody matches', () => {
    expect(filterWeeksByUser(groups, users, '  ')).toEqual(groups);
    expect(filterWeeksByUser(groups, users, 'cia')).toEqual([]);
  });
  it('never approves weeks hidden by the search', () => {
    const selected = new Set(['anna::2026-12-07', 'bo::2026-12-07']);
    const visible = filterWeeksByUser(groups, users, 'anna');
    expect(entryIdsForSelectedWeeks(visible, pruneSelection(visible, selected))).toEqual(['a1', 'a2']);
  });
});
