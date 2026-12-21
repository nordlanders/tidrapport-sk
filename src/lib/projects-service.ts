import { supabase } from '@/integrations/supabase/client';

// Read every page so creator searches also cover projects beyond the API row cap.
export async function fetchProjects() {
  const readPage = (offset: number) => supabase.from('projects')
    .select('id, name, description, customer_id, active, is_public, restrict_activities, require_time_type, is_default, is_capex, economic_project_number, opex_project_number, linked_entity_type, object_number, pob_number, project_type, created_at, ended_on, created_by, created_by_name, budget_hours, customer:customers(name), members:project_members(user_id), organizations:project_organizations(organization_id), managers:project_managers(user_id)')
    .order('name').order('id').range(offset, offset + 499);
  type Project = NonNullable<Awaited<ReturnType<typeof readPage>>['data']>[number];
  const projects: Project[] = [];
  while (true) {
    const { data, error } = await readPage(projects.length);
    if (error) throw error;
    if (!data?.length) return projects;
    projects.push(...data);
  }
}