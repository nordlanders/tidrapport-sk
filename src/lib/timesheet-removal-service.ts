import { supabase } from '@/integrations/supabase/client';

interface RemovableRow {
  key: string;
  is_absence: boolean;
  project_id: string | null;
}

/** Remove hidden project-only templates only when no visible row remains. */
export function projectsRemovedFromTimesheet(rows: readonly RemovableRow[], removedKeys: ReadonlySet<string>): string[] {
  const candidates = new Set(rows.filter(row => !row.is_absence && row.project_id && removedKeys.has(row.key)).map(row => row.project_id!));
  return [...candidates].filter(projectId =>
    !rows.some(row => !row.is_absence && row.project_id === projectId && !removedKeys.has(row.key)),
  );
}

/** The project itself and historical time are never deleted here. */
export async function deleteProjectPlaceholderTemplates(userId: string, projectIds: readonly string[]): Promise<void> {
  if (projectIds.length === 0) return;
  const { error } = await supabase.from('timesheet_templates')
    .delete()
    .eq('user_id', userId)
    .eq('is_absence', false)
    .in('project_id', [...projectIds])
    .is('activity_id', null);
  if (error) throw error;
}