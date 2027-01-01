import { supabase } from '@/integrations/supabase/client';
import type { OrganizationNode } from './organization-hierarchy';

/** Verify the affected row: a denied DELETE can otherwise look successful. */
export async function deleteProject(projectId: string): Promise<void> {
  const { data, error } = await supabase.from('projects').delete().eq('id', projectId).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Projektet kunde inte tas bort. Det kan redan vara borttaget eller så saknar du behörighet.');
}

export async function deactivateProject(projectId: string, endedOn: string): Promise<void> {
  const { data, error } = await supabase.from('projects').update({ active: false, ended_on: endedOn }).eq('id', projectId).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Projektet kunde inte inaktiveras. Du kan sakna behörighet.');
}

// Read every page so creator searches also cover projects beyond the API row cap.
export async function fetchProjects() {
  const readPage = (offset: number) => supabase.from('projects')
    .select('id, name, description, customer_id, activity_type_id, active, is_public, restrict_activities, require_time_type, is_default, is_capex, economic_project_number, opex_project_number, linked_entity_type, object_number, pob_number, project_type, created_at, ended_on, created_by, created_by_name, budget_hours, customer:customers(name), members:project_members(user_id), organizations:project_organizations(organization_id), managers:project_managers(user_id)')
    // Rows owned by the object register are maintained there, not as projects.
    .eq('is_object_project', false)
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

/** Organizations in their hierarchy, for choosing who may report time on a project. */
export async function fetchProjectOrganizations(): Promise<OrganizationNode[]> {
  const organizations: OrganizationNode[] = [];
  const pageSize = 500;
  while (true) {
    const { data, error } = await supabase
      .from('organizations')
      .select('id, name, parent_id')
      .order('name')
      .order('id')
      .range(organizations.length, organizations.length + pageSize - 1);
    if (error) throw error;
    organizations.push(...(data ?? []).map((row) => ({ id: row.id, name: row.name, parentId: row.parent_id })));
    if ((data ?? []).length < pageSize) return organizations;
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
