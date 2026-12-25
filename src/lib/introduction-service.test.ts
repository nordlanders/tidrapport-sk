import { beforeEach, describe, expect, it, vi } from 'vitest';
import { completeIntroduction, fetchIntroductionPending } from './introduction-service';

const { maybeSingle, upsert, eq, select, from } = vi.hoisted(() => ({
  maybeSingle: vi.fn(), upsert: vi.fn(), eq: vi.fn(), select: vi.fn(), from: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));

beforeEach(() => {
  vi.clearAllMocks();
  from.mockReturnValue({ select, upsert });
  select.mockReturnValue({ eq });
  eq.mockReturnValue({ maybeSingle });
});

describe('introduction completion', () => {
  it('shows the introduction to a new account with no completion', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await fetchIntroductionPending('new-user')).toBe(true);
    expect(eq).toHaveBeenCalledWith('user_id', 'new-user');
  });
  it('does not repeat the introduction for completed or existing accounts', async () => {
    maybeSingle.mockResolvedValue({ data: { user_id: 'existing-user' }, error: null });
    expect(await fetchIntroductionPending('existing-user')).toBe(false);
  });
  it('does not mistake a failed lookup for a new user', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: { message: 'Unavailable' } });
    await expect(fetchIntroductionPending('user')).rejects.toThrow('Introduktionen kunde inte hämtas');
  });
  it('records completion idempotently for only the supplied user', async () => {
    upsert.mockResolvedValue({ error: null });
    await completeIntroduction('user');
    expect(upsert).toHaveBeenCalledWith({ user_id: 'user' }, { onConflict: 'user_id', ignoreDuplicates: true });
  });
  it('reports a failed save instead of treating the introduction as complete', async () => {
    upsert.mockResolvedValue({ error: { message: 'Denied' } });
    await expect(completeIntroduction('user')).rejects.toThrow('Det gick inte att spara');
  });
});