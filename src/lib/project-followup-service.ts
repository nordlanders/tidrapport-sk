import { supabase } from '@/integrations/supabase/client';

export interface ProjectHours {
  total: number;
  approved: number;
  submitted: number;
  draft: number;
  returned: number;
}

/** Registered hours per project, limited by what the signed-in user may see. */
export async function fetchProjectHours(projectIds: string[]): Promise<Record<string, ProjectHours>> {
  if (projectIds.length === 0) return {};
  const { data, error } = await supabase.rpc('project_hours_summary', { _project_ids: projectIds });
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((row) => [row.project_id, {
    total: Number(row.total_hours),
    approved: Number(row.approved_hours),
    submitted: Number(row.submitted_hours),
    draft: Number(row.draft_hours),
    returned: Number(row.returned_hours),
  }]));
}

export interface ManagedProject {
  id: string;
  name: string;
  customer_name: string | null;
  budget_hours: number | null;
}

/** Projects the user is appointed project manager for, including ended ones. */
export async function fetchManagedProjects(userId: string): Promise<ManagedProject[]> {
  const { data, error } = await supabase.from('project_managers')
    .select('project:projects(id, name, budget_hours, customer:customers(name))')
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []).flatMap(({ project }) => project ? [{
    id: project.id, name: project.name, budget_hours: project.budget_hours, customer_name: project.customer?.name ?? null,
  }] : []).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
}

export interface UnsubmittedWeek {
  weekStart: string;
  hours: number;
}

/** The user's own earlier weeks with registered hours that were never submitted. */
export async function fetchUnsubmittedWeeks(): Promise<UnsubmittedWeek[]> {
  const { data, error } = await supabase.rpc('my_unsubmitted_weeks');
  if (error) throw error;
  return (data ?? []).map((row) => ({ weekStart: row.week_start, hours: Number(row.total_hours) }));
}

export async function fetchUserNames(userIds: string[]): Promise<Record<string, { full_name: string | null; email: string | null }>> {
  if (userIds.length === 0) return {};
  const { data, error } = await supabase.rpc('get_users_display', { _ids: userIds });
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((row) => [row.id, { full_name: row.full_name, email: row.email }]));
}
