import { supabase } from '@/integrations/supabase/client';

export interface ProjectTimeDetails {
  activityType: string | null;
  managerNames: string[];
  configurationItem: string | null;
}

/** Activity type, object/CI and manager names for projects the signed-in user may already view. */
export async function fetchProjectTimeDetails(projectIds: string[]): Promise<Record<string, ProjectTimeDetails>> {
  const uniqueIds = [...new Set(projectIds)].sort();
  if (uniqueIds.length === 0) return {};

  const details: Record<string, ProjectTimeDetails> = {};
  while (true) {
    const offset = Object.keys(details).length;
    const { data, error } = await supabase
      .rpc('project_time_details', { _project_ids: uniqueIds })
      .order('project_id')
      .range(offset, offset + 499);
    if (error) throw error;
    if (!data?.length) break;
    for (const row of data) {
      details[row.project_id] = {
        activityType: row.activity_type,
        managerNames: row.manager_names ?? [],
        configurationItem: row.configuration_item ?? null,
      };
    }
  }
  return details;
}
