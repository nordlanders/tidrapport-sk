import { supabase } from '@/integrations/supabase/client';

export async function fetchPendingApprovalCount(): Promise<number> {
  const { data, error } = await supabase.rpc('count_pending_approval_weeks');
  if (error) throw error;
  return Number(data ?? 0);
}