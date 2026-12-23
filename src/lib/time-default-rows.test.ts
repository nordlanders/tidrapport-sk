import { describe, expect, it } from 'vitest';
import { shouldSeedDefaultProject, withoutRedundantProjectPlaceholders } from './time-default-rows';

const placeholder = { is_absence: false, project_id: 'shared', activity_id: null };
const activityRows = ['a', 'b', 'c', 'd'].map(activity_id => ({ ...placeholder, activity_id }));

describe('default project rows', () => {
  it('does not add an empty Gemensamma row when its activities are in templates', () => {
    expect(shouldSeedDefaultProject('shared', [], activityRows)).toBe(false);
  });

  it('does not add an empty row when the project already has saved time', () => {
    expect(shouldSeedDefaultProject('shared', [activityRows[0]], [])).toBe(false);
    expect(shouldSeedDefaultProject('shared', [placeholder], [])).toBe(false);
  });

  it('still adds a default project that has no rows', () => {
    expect(shouldSeedDefaultProject('other', activityRows, [placeholder])).toBe(true);
  });

  it('ignores an old blank template when activity templates already cover the project', () => {
    expect(withoutRedundantProjectPlaceholders([placeholder, ...activityRows], [])).toEqual(activityRows);
  });

  it('ignores a blank template when a saved activity covers the project, without changing entries', () => {
    const entries = [activityRows[0], placeholder];
    expect(withoutRedundantProjectPlaceholders([placeholder], entries)).toEqual([]);
    expect(entries).toEqual([activityRows[0], placeholder]);
  });

  it('preserves lone placeholders, other projects, absence rows and distinct time types', () => {
    const absence = { ...placeholder, is_absence: true };
    const other = { ...placeholder, project_id: 'other' };
    const variants = activityRows.map((row, index) => ({ ...row, time_type_id: `type-${index}` }));
    expect(withoutRedundantProjectPlaceholders([placeholder], [])).toEqual([placeholder]);
    expect(withoutRedundantProjectPlaceholders([absence, other, ...variants], [])).toEqual([absence, other, ...variants]);
  });
});