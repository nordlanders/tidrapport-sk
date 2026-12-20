import { supabase } from '@/integrations/supabase/client';

export interface ReportProject {
  id: string;
  name: string;
  customer_name: string | null;
}

export async function fetchReportProjects(userId: string, fullCatalogue: boolean): Promise<ReportProject[]> {
  if (fullCatalogue) {
    const projects: ReportProject[] = [];
    let offset = 0;
    while (true) {
      const { data, error } = await supabase.from('projects')
        .select('id, name, customer:customers(name)')
        .order('name').order('id').range(offset, offset + 499);
      if (error) throw error;
      if (!data?.length) break;
      projects.push(...data.map((project) => ({
        id: project.id, name: project.name, customer_name: project.customer?.name ?? null,
      })));
      offset += data.length;
    }
    return projects;
  }

  const { data, error } = await supabase.from('project_members')
    .select('project:projects(id, name, active, customer:customers(name))')
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []).flatMap(({ project }) => project?.active ? [{
    id: project.id, name: project.name, customer_name: project.customer?.name ?? null,
  }] : []).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
}