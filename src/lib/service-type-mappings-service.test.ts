import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mappedActivityType, saveServiceTypeMapping } from './service-type-mappings-service';
const mocks = vi.hoisted(() => ({ from: vi.fn(), update: vi.fn(), eq: vi.fn(), select: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
beforeEach(() => {
  vi.clearAllMocks();
  const query = { update: mocks.update, eq: mocks.eq, select: mocks.select };
  mocks.from.mockReturnValue(query); mocks.update.mockReturnValue(query); mocks.eq.mockReturnValue(query);
  mocks.select.mockResolvedValue({ data: [{ id: 'mapping' }], error: null });
});
describe('service type mappings', () => {
  it('uses the mapped activity type when an object is selected', () => {
    expect(mappedActivityType({ activityTypeId: 'type-1914', activityTypeHidden: false }, false)).toBe('type-1914');
  });
  it('does not invent an activity type for an unmapped object', () => {
    expect(mappedActivityType({ activityTypeId: null }, true)).toBeNull();
    expect(mappedActivityType(undefined, false)).toBeNull();
  });
  it('allows hidden mappings only for administrators', () => {
    expect(mappedActivityType({ activityTypeId: 'hidden', activityTypeHidden: true }, false)).toBeNull();
    expect(mappedActivityType({ activityTypeId: 'hidden', activityTypeHidden: true }, true)).toBe('hidden');
  });
  it('saves the chosen mapping only', async () => {
    await saveServiceTypeMapping({ id: 'mapping', activityTypeId: 'type-1914' });
    expect(mocks.from).toHaveBeenCalledWith('service_type_activity_mappings');
    expect(mocks.update).toHaveBeenCalledWith({ activity_type_id: 'type-1914' });
    expect(mocks.eq).toHaveBeenCalledWith('id', 'mapping');
  });
  it('clears the mapping when no mapping is selected', async () => {
    await saveServiceTypeMapping({ id: 'mapping', activityTypeId: null });
    expect(mocks.update).toHaveBeenCalledWith({ activity_type_id: null });
  });
  it('rejects a save that changed no row', async () => {
    mocks.select.mockResolvedValue({ data: [], error: null });
    await expect(saveServiceTypeMapping({ id: 'mapping', activityTypeId: null })).rejects.toThrow('Kopplingen kunde inte sparas');
  });
});
