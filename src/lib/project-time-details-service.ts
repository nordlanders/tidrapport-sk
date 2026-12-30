import { supabase } from '@/integrations/supabase/client';

export interface ProjectTimeDetails {
  activityNames: string[];
  managerNames: string[];
}

/** Activity and manager names for projects the signed-in user may already view. */
export async function fetchProjectTimeDetails(projectIds: string[]): Promise<Record<string, ProjectTimeDetails>> {
  const uniqueIds = [...new Set(projectIds)].sort();
  if (uniqueIds.length === 0) return {};

  const details: Record<string, ProjectTimeDetails> = {};
  while (true) {
    const { data, error } = await supabase
      .rpc('project_time_details', { _project_ids: uniqueIds })
      .order('project_id')
      .range(Object.keys(details).length, Object.keys(details).length + 499);
    if (error) throw error;
    if (!data?.length) break;
    for (const row of data) {
      details[row.project_id] = {
        activityNames: row.activity_names ?? [],
        managerNames: row.manager_names ?? [],
      };
    }
  }
  return details;
}
