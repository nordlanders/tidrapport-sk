import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteProjectPlaceholderTemplates, projectsRemovedFromTimesheet } from './timesheet-removal-service';

const mocks = vi.hoisted(() => ({ from: vi.fn(), delete: vi.fn(), eq: vi.fn(), in: vi.fn(), is: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
beforeEach(() => {
  vi.clearAllMocks();
  const query = { delete: mocks.delete, eq: mocks.eq, in: mocks.in, is: mocks.is };
  mocks.from.mockReturnValue(query);
  mocks.delete.mockReturnValue(query);
  mocks.eq.mockReturnValue(query);
  mocks.in.mockReturnValue(query);
  mocks.is.mockResolvedValue({ error: null });
});

const activity = { key: 'activity', is_absence: false, project_id: '98765' };
const otherVariant = { ...activity, key: 'other-time-type' };

describe('timesheet project removal', () => {
  it('cleans the hidden placeholder when the last activity is removed', () => {
    expect(projectsRemovedFromTimesheet([activity], new Set(['activity']))).toEqual(['98765']);
  });
  it('preserves the project when another activity or time-type variant remains', () => {
    expect(projectsRemovedFromTimesheet([activity, otherVariant], new Set(['activity']))).toEqual([]);
  });
  it('cleans each fully removed project once, excluding absence and blank rows', () => {
    const absence = { key: 'absence', is_absence: true, project_id: null };
    const blank = { key: 'blank', is_absence: false, project_id: null };
    expect(projectsRemovedFromTimesheet([activity, otherVariant, absence, blank], new Set(['activity', 'other-time-type', 'absence', 'blank']))).toEqual(['98765']);
  });
  it('deletes only the caller’s empty project templates, not activities or time entries', async () => {
    await deleteProjectPlaceholderTemplates('owner', ['98765']);
    expect(mocks.from).toHaveBeenCalledExactlyOnceWith('timesheet_templates');
    expect(mocks.eq).toHaveBeenCalledWith('user_id', 'owner');
    expect(mocks.eq).toHaveBeenCalledWith('is_absence', false);
    expect(mocks.in).toHaveBeenCalledWith('project_id', ['98765']);
    expect(mocks.is).toHaveBeenCalledWith('activity_id', null);
  });
  it('does nothing if some rows remain and surfaces failed deletions', async () => {
    await deleteProjectPlaceholderTemplates('owner', []);
    expect(mocks.from).not.toHaveBeenCalled();
    mocks.is.mockResolvedValue({ error: new Error('Deletion failed') });
    await expect(deleteProjectPlaceholderTemplates('owner', ['98765'])).rejects.toThrow('Deletion failed');
  });
});