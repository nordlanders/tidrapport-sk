import { describe, expect, it } from 'vitest';
import { chunk, entryIdsForSelectedWeeks, pruneSelection } from './bulk-approval';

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
});
