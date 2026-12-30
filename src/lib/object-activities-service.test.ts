import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchObjectActivityIds, isActivityAllowedForProject, saveObjectActivities } from './object-activities-service';

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), update: vi.fn(), in: vi.fn(), select: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from, rpc: mocks.rpc } }));

beforeEach(() => {
  vi.resetAllMocks();
  const query = { update: mocks.update, in: mocks.in, select: mocks.select };
  mocks.from.mockReturnValue(query);
  mocks.update.mockReturnValue(query);
  mocks.in.mockReturnValue(query);
});

const rules = {
  allowedIds: new Set(['support', 'meeting', 'locked']),
  objectActivityIds: new Set(['support', 'manager-only']),
  linkedProjects: { locked: new Set(['project']) },
};
const object = { id: 'object', restrict_activities: false, is_object_project: true };
const project = { id: 'project', restrict_activities: false, is_object_project: false };

describe('activities on objects and projects', () => {
  it('offers only the standard activities on an object, within the user group', () => {
    expect(isActivityAllowedForProject('support', object, rules)).toBe(true);
    expect(isActivityAllowedForProject('meeting', object, rules)).toBe(false);
    expect(isActivityAllowedForProject('manager-only', object, rules)).toBe(false);
  });
  it('leaves ordinary projects unaffected by the standard activities', () => {
    expect(isActivityAllowedForProject('meeting', project, rules)).toBe(true);
    expect(isActivityAllowedForProject('locked', project, rules)).toBe(true);
    expect(isActivityAllowedForProject('locked', { ...project, id: 'other' }, rules)).toBe(false);
    expect(isActivityAllowedForProject('meeting', { ...project, restrict_activities: true }, rules)).toBe(false);
    expect(isActivityAllowedForProject('locked', { ...project, restrict_activities: true }, rules)).toBe(true);
  });
});

describe('maintaining standard activities', () => {
  it('writes only what changed', async () => {
    mocks.select.mockResolvedValueOnce({ data: [{ id: 'new' }], error: null }).mockResolvedValueOnce({ data: [{ id: 'old' }], error: null });
    await saveObjectActivities(['old', 'kept'], ['kept', 'new']);
    expect(mocks.update.mock.calls).toEqual([[{ is_object_default: true }], [{ is_object_default: false }]]);
    expect(mocks.in.mock.calls).toEqual([['id', ['new']], ['id', ['old']]]);
  });
  it('does not claim success when permissions hide the activity', async () => {
    mocks.select.mockResolvedValue({ data: [], error: null });
    await expect(saveObjectActivities([], ['new'])).rejects.toThrow('kunde inte sparas');
  });
  it('fails closed when the list cannot be read', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error('Denied') });
    await expect(fetchObjectActivityIds()).rejects.toThrow('Kunde inte hämta aktiviteterna för objekt och CI');
  });
});
