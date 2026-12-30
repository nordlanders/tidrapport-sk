import { beforeEach, describe, expect, it, vi } from 'vitest';
import { configurationItemLabel, fetchProjectConfigurationItems } from './project-configuration-items-service';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), order: vi.fn(), range: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));

beforeEach(() => {
  vi.clearAllMocks();
  const query = { order: mocks.order, range: mocks.range };
  mocks.rpc.mockReturnValue(query);
  mocks.order.mockReturnValue(query);
});

describe('project configuration items', () => {
  it('labels CI and object numbers together with the system name', () => {
    expect(configurationItemLabel({ ciNumber: 'CI-42', objectNumber: '0123456', name: 'Digital arbetsplats' }))
      .toBe('CI-nummer CI-42 · Objektnummer 0123456 · Digital arbetsplats');
    expect(configurationItemLabel({ ciNumber: 'CI-42', objectNumber: null, name: 'Digital arbetsplats' }))
      .toBe('CI-nummer CI-42 · Digital arbetsplats');
  });

  it('reads every page and maps the limited register fields', async () => {
    mocks.range.mockResolvedValueOnce({
      data: [{ id: 'item-a', ci_number: 'CI-42', name: 'Digital arbetsplats', object_number: '0123456', is_active: true }],
      error: null,
    }).mockResolvedValueOnce({
      data: [{ id: 'item-b', ci_number: null, name: 'Äldre system', object_number: '7654321', is_active: false }],
      error: null,
    }).mockResolvedValueOnce({ data: [], error: null });

    await expect(fetchProjectConfigurationItems()).resolves.toEqual([
      { id: 'item-a', ciNumber: 'CI-42', name: 'Digital arbetsplats', objectNumber: '0123456', isActive: true },
      { id: 'item-b', ciNumber: null, name: 'Äldre system', objectNumber: '7654321', isActive: false },
    ]);
    expect(mocks.rpc).toHaveBeenCalledWith('project_configuration_items_with_mapping');
    expect(mocks.order).toHaveBeenCalledWith('id');
    expect(mocks.range).toHaveBeenNthCalledWith(2, 1, 500);
    expect(mocks.range).toHaveBeenNthCalledWith(3, 2, 501);
  });

  it('does not return partial options when a read fails', async () => {
    mocks.range.mockResolvedValue({ data: null, error: new Error('Läsfel') });
    await expect(fetchProjectConfigurationItems()).rejects.toThrow('Läsfel');
  });
});
