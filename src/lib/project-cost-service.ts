import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

type EntryStatus = Database['public']['Enums']['entry_status'];

export interface CostRow { employmentType: string | null; hours: number; cost: number; unpricedHours: number }

/** Cost of a project's registered time in the period, per category. Empty when the caller may not follow the project up. */
export async function fetchProjectCost(projectId: string, from: string, to: string, status: EntryStatus | 'all'): Promise<CostRow[]> {
  const { data, error } = await supabase.rpc('project_costs', {
    _project_ids: [projectId], _from: from, _to: to, ...(status === 'all' ? {} : { _status: status }),
  });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    employmentType: row.employment_type, hours: Number(row.hours), cost: Number(row.cost), unpricedHours: Number(row.unpriced_hours),
  }));
}
