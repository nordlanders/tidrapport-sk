import { expect, it, vi } from 'vitest';
import { fetchDelegations } from './deputy-service';

const { rpc, range } = vi.hoisted(() => ({ rpc: vi.fn(), range: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => {
  const query = { select: () => query, order: () => query, range };
  return { supabase: { rpc, from: () => query } };
});

it('labels partners whose names are withheld after the assignment as former', async () => {
  range.mockResolvedValue({
    data: [{ id: 'd', delegator_id: 'boss', delegate_id: 'me', starts_on: '2026-01-01', ends_on: '2026-01-31', is_active: true }],
    error: null,
  });
  rpc.mockResolvedValue({ data: [{ id: 'me', full_name: 'Eva Ek', email: null }], error: null });
  const [delegation] = await fetchDelegations();
  expect(delegation).toMatchObject({ delegatorName: 'Tidigare chef', delegateName: 'Eva Ek' });
});
