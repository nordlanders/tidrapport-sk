import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPortfolio } from './portfolio-service';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), range: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('xlsx', () => ({}));

const row = (id: string, projectType: string | null = 'development') => ({
  project_id: id, name: `Projekt ${id}`, project_type: projectType, active: true, ended_on: null, customer_name: null,
  is_capex: false, economic_project_number: null, opex_project_number: '12345', pob_number: null,
  linked_entity_type: null, object_number: null, budget_hours: '100', total_hours: '42.5', month_hours: '8',
  manager_names: ['Anna Berg'],
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rpc.mockReturnValue({ range: mocks.range });
});

describe('fetchPortfolio', () => {
  it('reads every page and converts hours to numbers', async () => {
    mocks.range.mockResolvedValueOnce({ data: [row('a')], error: null })
      .mockResolvedValueOnce({ data: [row('b')], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    const projects = await fetchPortfolio();
    expect(projects.map((p) => p.id)).toEqual(['a', 'b']);
    expect(projects[0]).toMatchObject({ budgetHours: 100, totalHours: 42.5, monthHours: 8, managerNames: ['Anna Berg'] });
    expect(mocks.range).toHaveBeenNthCalledWith(2, 1, 1000);
  });

  it('leaves out projects that are not development projects', async () => {
    mocks.range.mockResolvedValueOnce({ data: [row('a'), row('b', 'line'), row('c', 'object'), row('d', null)], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    expect((await fetchPortfolio()).map((p) => p.id)).toEqual(['a']);
  });

  it('reports a refused request instead of an empty portfolio', async () => {
    mocks.range.mockResolvedValueOnce({ data: null, error: new Error('Portfolio access denied') });
    await expect(fetchPortfolio()).rejects.toThrow('Portfolio access denied');
  });
});
