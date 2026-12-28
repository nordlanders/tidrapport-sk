import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchTimeProjects } from './time-projects-service';

const mocks = vi.hoisted(() => ({ from: vi.fn(), or: vi.fn(), eq: vi.fn(), range: vi.fn(), maybeSingle: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));

beforeEach(() => {
  vi.resetAllMocks();
  const query = { select: vi.fn(), order: vi.fn(), eq: mocks.eq, or: mocks.or, range: mocks.range, maybeSingle: mocks.maybeSingle };
  query.select.mockReturnValue(query);
  query.order.mockReturnValue(query);
  mocks.eq.mockReturnValue(query);
  mocks.or.mockReturnValue(query);
  mocks.from.mockReturnValue(query);
});

describe('personal time project choices', () => {
  it('keeps public projects, direct memberships and own organization, without a role bypass', async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { organization_id: 'own-org' }, error: null });
    mocks.range.mockResolvedValueOnce({ data: [{ project_id: 'member' }], error: null })
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: [{ project_id: 'organization' }], error: null })
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: [{ id: 'public', name: 'Gemensamt' }], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchTimeProjects('manager')).toEqual([{ id: 'public', name: 'Gemensamt' }]);
    expect(mocks.eq).toHaveBeenCalledWith('user_id', 'manager');
    expect(mocks.eq).toHaveBeenCalledWith('organization_id', 'own-org');
    expect(mocks.or).toHaveBeenCalledWith('is_public.eq.true,id.in.(member,organization)');
    expect(mocks.from).toHaveBeenCalledWith('active_projects');
  });

  it('keeps public projects when there is no organization or membership', async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { organization_id: null }, error: null });
    mocks.range.mockResolvedValue({ data: [], error: null });
    expect(await fetchTimeProjects('admin')).toEqual([]);
    expect(mocks.or).toHaveBeenCalledWith('is_public.eq.true');
    expect(mocks.from).not.toHaveBeenCalledWith('project_organizations');
  });

  it('adds manager projects for line managers only', async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { organization_id: null }, error: null });
    mocks.range.mockResolvedValue({ data: [], error: null });
    await fetchTimeProjects('line-manager', true);
    expect(mocks.or).toHaveBeenLastCalledWith('is_public.eq.true,project_type.eq.manager');
    await fetchTimeProjects('employee', false);
    expect(mocks.or).toHaveBeenLastCalledWith('is_public.eq.true');
  });

  it('fails closed when eligibility cannot be read', async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: new Error('Read failed') });
    await expect(fetchTimeProjects('admin')).rejects.toThrow('Read failed');
    expect(mocks.from).not.toHaveBeenCalledWith('active_projects');
  });
});