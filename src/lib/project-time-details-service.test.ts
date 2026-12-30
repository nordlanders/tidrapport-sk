import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchProjectTimeDetails } from './project-time-details-service';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), order: vi.fn(), range: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));

beforeEach(() => {
  vi.clearAllMocks();
  const query = { order: mocks.order, range: mocks.range };
  mocks.rpc.mockReturnValue(query);
  mocks.order.mockReturnValue(query);
});

describe('project time details', () => {
  it('does not call the database without projects', async () => {
    await expect(fetchProjectTimeDetails([])).resolves.toEqual({});
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('reads every page and maps activity type and manager names by project', async () => {
    mocks.range.mockResolvedValueOnce({
      data: [{ project_id: 'project-a', activity_type: '1160 – Overhead kostnader', manager_names: ['Anna Berg'], configuration_item: 'CI-nummer CI-42 · Digital arbetsplats' }],
      error: null,
    }).mockResolvedValueOnce({
      data: [{ project_id: 'project-b', activity_type: null, manager_names: [], configuration_item: null }],
      error: null,
    }).mockResolvedValueOnce({ data: [], error: null });

    await expect(fetchProjectTimeDetails(['project-b', 'project-a', 'project-a'])).resolves.toEqual({
      'project-a': { activityType: '1160 – Overhead kostnader', managerNames: ['Anna Berg'], configurationItem: 'CI-nummer CI-42 · Digital arbetsplats' },
      'project-b': { activityType: null, managerNames: [], configurationItem: null },
    });
    expect(mocks.rpc).toHaveBeenCalledWith('project_time_details', { _project_ids: ['project-a', 'project-b'] });
    expect(mocks.range).toHaveBeenNthCalledWith(1, 0, 499);
    expect(mocks.range).toHaveBeenNthCalledWith(2, 1, 500);
    expect(mocks.range).toHaveBeenNthCalledWith(3, 2, 501);
  });

  it('does not return partial project details when a read fails', async () => {
    mocks.range.mockResolvedValue({ data: null, error: new Error('Läsfel') });
    await expect(fetchProjectTimeDetails(['project-a'])).rejects.toThrow('Läsfel');
  });
});
