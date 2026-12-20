import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchReportProjects } from './report-projects-service';

const mocks = vi.hoisted(() => ({ from: vi.fn(), select: vi.fn(), order: vi.fn(), range: vi.fn(), eq: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
beforeEach(() => {
  vi.clearAllMocks();
  const query = { select: mocks.select, order: mocks.order, range: mocks.range, eq: mocks.eq };
  mocks.from.mockReturnValue(query);
  mocks.select.mockReturnValue(query);
  mocks.order.mockReturnValue(query);
});

describe('report project catalogue', () => {
  it('includes every visible project, including ended projects, for full catalogue roles', async () => {
    mocks.range.mockResolvedValueOnce({ data: [
      { id: 'active', name: 'Linje', customer: null },
      { id: 'ended', name: 'Avslutat', customer: { name: 'Kommunen' } },
    ], error: null }).mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchReportProjects('reviewer', true)).toEqual([
      { id: 'active', name: 'Linje', customer_name: null },
      { id: 'ended', name: 'Avslutat', customer_name: 'Kommunen' },
    ]);
    expect(mocks.from).toHaveBeenCalledWith('projects');
    expect(mocks.eq).not.toHaveBeenCalled();
    expect(mocks.range).toHaveBeenNthCalledWith(2, 2, 501);
  });

  it('retains active membership project choices for other roles', async () => {
    mocks.eq.mockResolvedValue({ data: [
      { project: { id: 'a', name: 'Aktivt', active: true, customer: null } },
      { project: { id: 'b', name: 'Avslutat', active: false, customer: null } },
    ], error: null });
    expect(await fetchReportProjects('employee', false)).toEqual([{ id: 'a', name: 'Aktivt', customer_name: null }]);
    expect(mocks.from).toHaveBeenCalledWith('project_members');
    expect(mocks.eq).toHaveBeenCalledWith('user_id', 'employee');
  });

  it('reports failed reads instead of returning an incomplete catalogue', async () => {
    mocks.range.mockResolvedValueOnce({ data: null, error: new Error('Request failed') });
    await expect(fetchReportProjects('reviewer', true)).rejects.toThrow('Request failed');
  });
});
