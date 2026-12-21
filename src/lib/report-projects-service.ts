import { supabase } from '@/integrations/supabase/client';
import { fetchManagedProjects } from './project-followup-service';

export interface ReportProject {
  id: string;
  name: string;
  customer_name: string | null;
  budget_hours: number | null;
}

export async function fetchReportProjects(userId: string, fullCatalogue: boolean): Promise<ReportProject[]> {
  if (fullCatalogue) {
    const projects: ReportProject[] = [];
    let offset = 0;
    while (true) {
      const { data, error } = await supabase.from('projects')
        .select('id, name, budget_hours, customer:customers(name)')
        .order('name').order('id').range(offset, offset + 499);
      if (error) throw error;
      if (!data?.length) break;
      projects.push(...data.map((project) => ({
        id: project.id, name: project.name, customer_name: project.customer?.name ?? null, budget_hours: project.budget_hours,
      })));
      offset += data.length;
    }
    return projects;
  }

  const { data, error } = await supabase.from('project_members')
    .select('project:projects(id, name, active, budget_hours, customer:customers(name))')
    .eq('user_id', userId);
  if (error) throw error;
  // Project managers also follow up projects they are not members of, including ended ones.
  const managed = await fetchManagedProjects(userId);
  const byId = new Map<string, ReportProject>(managed.map((project) => [project.id, project]));
  for (const { project } of data ?? []) {
    if (project?.active && !byId.has(project.id)) {
      byId.set(project.id, { id: project.id, name: project.name, customer_name: project.customer?.name ?? null, budget_hours: project.budget_hours });
    }
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'sv'));
}