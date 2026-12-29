import { supabase } from '@/integrations/supabase/client';

interface AdjustmentCaller {
  userId: string;
  isAdmin: boolean;
  isLineManager: boolean;
}

/**
 * The people whose time entries the caller may change, not only review.
 * Display only: the database trigger guard_time_entry_update decides.
 */
export async function fetchAdjustableUserIds(caller: AdjustmentCaller, ownerIds: readonly string[]): Promise<Set<string>> {
  if (caller.isAdmin) return new Set(ownerIds);
  if (!caller.isLineManager) return new Set();
  const checks = await Promise.all(ownerIds.map(async (ownerId) => {
    const { data, error } = await supabase.rpc('manager_can_adjust_user', { _manager: caller.userId, _user: ownerId });
    if (error) throw error;
    return data === true;
  }));
  return new Set(ownerIds.filter((_, index) => checks[index]));
}
