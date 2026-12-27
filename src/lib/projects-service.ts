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

export interface ProjectCustomer { id: string; name: string }
export interface AssignableUser { id: string; full_name: string | null; email: string }

/** Customer names for the project form; contact details stay with administrators. */
export async function fetchProjectCustomers(): Promise<ProjectCustomer[]> {
  const { data, error } = await supabase.rpc('get_customers_basic');
  if (error) throw error;
  return data ?? [];
}

/** Everyone who can be chosen as project member or project manager. */
export async function fetchAssignableUsers(): Promise<AssignableUser[]> {
  const users: AssignableUser[] = [];
  while (true) {
    const { data, error } = await supabase.rpc('project_assignable_users').range(users.length, users.length + 499);
    if (error) throw error;
    if (!data?.length) return users;
    users.push(...data);
  }
}

/** Total registered hours per project the caller maintains or leads; other projects are left out of the result. */
export async function fetchProjectBudgetUsage(projectIds: string[]): Promise<Record<string, number>> {
  if (projectIds.length === 0) return {};
  const { data, error } = await supabase.rpc('project_budget_usage', { _project_ids: projectIds });
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((row) => [row.project_id, Number(row.total_hours)]));
}
