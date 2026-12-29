import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchAdjustableUserIds } from './time-adjustment-service';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));

describe('fetchAdjustableUserIds', () => {
  beforeEach(() => { rpc.mockReset(); });

  it('lets approvers and deputies review only', async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    const ids = await fetchAdjustableUserIds({ userId: 'me', isAdmin: false, isLineManager: false }, ['a', 'b']);
    expect([...ids]).toEqual([]);
  });

  it('lets a line manager adjust only people in their own scope, not those reached as deputy', async () => {
    rpc.mockImplementation((_name: string, args: { _user: string }) => Promise.resolve({ data: args._user === 'own', error: null }));
    const ids = await fetchAdjustableUserIds({ userId: 'me', isAdmin: false, isLineManager: true }, ['own', 'deputy-scope']);
    expect([...ids]).toEqual(['own']);
  });

  it('lets administrators adjust everyone', async () => {
    const ids = await fetchAdjustableUserIds({ userId: 'me', isAdmin: true, isLineManager: false }, ['a', 'b']);
    expect([...ids]).toEqual(['a', 'b']);
  });
});
