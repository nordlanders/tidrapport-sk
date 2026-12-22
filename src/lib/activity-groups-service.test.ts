import { beforeEach, expect, it, vi } from 'vitest';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
import { fetchSelectableActivities } from './activity-groups-service';

beforeEach(() => rpc.mockReset());
it('uses the time owner, not the manager making the adjustment', async () => {
  rpc.mockResolvedValue({ data: [{ id: 'employee-activity' }], error: null });
  expect(await fetchSelectableActivities('employee-id')).toEqual([{ id: 'employee-activity' }]);
  expect(rpc).toHaveBeenCalledWith('selectable_activities', { _user_id: 'employee-id' });
});
it('fails closed when the permission lookup fails', async () => {
  rpc.mockResolvedValue({ data: null, error: new Error('Denied') });
  await expect(fetchSelectableActivities('other-user')).rejects.toThrow('Kunde inte hämta tillåtna aktiviteter');
});