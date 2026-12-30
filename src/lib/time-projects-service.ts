import { supabase } from '@/integrations/supabase/client';
import { MANAGER_PROJECT_TYPE } from './project-filter';

// Report visibility does not grant eligibility for personal time registration.
// Manager projects are open to every line manager; others need membership or an organization link.
export async function fetchTimeProjects(userId: string, isLineManager = false) {
  const { data: profile, error: profileError } = await supabase.from('profiles')
    .select('organization_id').eq('id', userId).maybeSingle();
  if (profileError) throw profileError;

  const projectIds = new Set<string>();
  for (const table of ['project_members', 'project_organizations'] as const) {
    if (table === 'project_organizations' && !profile?.organization_id) continue;
    let offset = 0;
    while (true) {
      const query = table === 'project_members'
        ? supabase.from('project_members').select('project_id').eq('user_id', userId)
        : supabase.from('project_organizations').select('project_id').eq('organization_id', profile!.organization_id!);
      const { data, error } = await query.order('project_id').range(offset, offset + 499);
      if (error) throw error;
      if (!data?.length) break;
      data.forEach(({ project_id }) => projectIds.add(project_id));
      offset += data.length;
    }
  }

  const eligibility = [
    'is_public.eq.true',
    ...(isLineManager ? [`project_type.eq.${MANAGER_PROJECT_TYPE}`] : []),
    ...(projectIds.size ? [`id.in.(${[...projectIds].join(',')})`] : []),
  ].join(',');
  const readPage = (offset: number) => supabase.from('active_projects')
    .select('id, name, description, restrict_activities, require_time_type, is_default, is_capex, economic_project_number, opex_project_number, linked_entity_type, object_number, is_object_project, pob_number, created_at, ended_on, customer:customers(name)')
    .or(eligibility).order('name').order('id').range(offset, offset + 499);
  const projects: NonNullable<Awaited<ReturnType<typeof readPage>>['data']> = [];
  while (true) {
    const { data, error } = await readPage(projects.length);
    if (error) throw error;
    if (!data?.length) break;
    projects.push(...data);
  }
  return projects;
}