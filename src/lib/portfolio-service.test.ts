import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPortfolio } from './portfolio-service';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), range: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('xlsx', () => ({}));

const row = (id: string, projectType: string | null = 'development') => ({
  project_id: id, name: `Projekt ${id}`, project_type: projectType, active: true, ended_on: null, customer_name: null,
  is_capex: false, economic_project_number: null, opex_project_number: '12345', pob_number: null,
  linked_entity_type: null, object_number: null, budget_hours: '100', total_hours: '42.5', month_hours: '8',
  manager_names: ['Anna Berg'], activity_type: '1160 – Overheadkostnader',
});

beforeEach(() => {
  vi.clearAllMocks();
  const costRange = vi.fn().mockResolvedValueOnce({ data: [{ project_id: 'a', cost: '27625', unpriced_hours: '2' }], error: null }).mockResolvedValue({ data: [], error: null });
  mocks.rpc.mockImplementation((name: string) => ({ range: name === 'portfolio_costs' ? costRange : mocks.range }));
});

describe('fetchPortfolio', () => {
  it('reads every page and converts hours to numbers', async () => {
    mocks.range.mockResolvedValueOnce({ data: [row('a')], error: null })
      .mockResolvedValueOnce({ data: [row('b')], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    const projects = await fetchPortfolio();
    expect(projects.map((p) => p.id)).toEqual(['a', 'b']);
    expect(projects[0]).toMatchObject({ activityType: '1160 – Overheadkostnader', budgetHours: 100, totalHours: 42.5, monthHours: 8, managerNames: ['Anna Berg'], cost: 27625, unpricedHours: 2 });
    expect(projects[1]).toMatchObject({ cost: 0, unpricedHours: 0 });
    expect(mocks.range).toHaveBeenNthCalledWith(2, 1, 1000);
    expect(mocks.rpc).toHaveBeenCalledWith('project_portfolio_with_activity_types');
  });

  it('keeps ordinary projects without a legacy type and leaves out object projects', async () => {
    mocks.range.mockResolvedValueOnce({ data: [row('a'), row('b', 'line'), row('c', 'object'), row('d', null), row('e', 'manager')], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    expect((await fetchPortfolio()).map((p) => p.id)).toEqual(['a', 'b', 'd', 'e']);
    expect(mocks.range).toHaveBeenNthCalledWith(2, 5, 1004);
  });

  it('reports a refused request instead of an empty portfolio', async () => {
    mocks.range.mockResolvedValueOnce({ data: null, error: new Error('Portfolio access denied') });
    await expect(fetchPortfolio()).rejects.toThrow('Portfolio access denied');
  });
});
