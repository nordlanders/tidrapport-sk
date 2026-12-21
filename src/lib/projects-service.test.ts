import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchProjects } from './projects-service';

const mocks = vi.hoisted(() => ({ from: vi.fn(), select: vi.fn(), order: vi.fn(), range: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
beforeEach(() => {
  vi.clearAllMocks();
  const query = { select: mocks.select, order: mocks.order, range: mocks.range };
  mocks.from.mockReturnValue(query);
  mocks.select.mockReturnValue(query);
  mocks.order.mockReturnValue(query);
});

describe('project creator catalogue', () => {
  it('keeps creator information and reads until the catalogue is exhausted', async () => {
    const project = { id: 'a', created_by: 'creator-a', created_by_name: 'Mikael Nordlander' };
    mocks.range.mockResolvedValueOnce({ data: [project], error: null })
      .mockResolvedValueOnce({ data: [{ id: 'b', created_by: null, created_by_name: null }], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchProjects()).toEqual([project, { id: 'b', created_by: null, created_by_name: null }]);
    expect(mocks.select).toHaveBeenCalledWith(expect.stringContaining('created_by, created_by_name'));
    expect(mocks.range).toHaveBeenNthCalledWith(2, 1, 500);
    expect(mocks.range).toHaveBeenNthCalledWith(3, 2, 501);
    expect(mocks.order).toHaveBeenCalledWith('id');
  });
  it('reports failures rather than returning incomplete search results', async () => {
    mocks.range.mockResolvedValue({ data: null, error: new Error('Request failed') });
    await expect(fetchProjects()).rejects.toThrow('Request failed');
  });
});