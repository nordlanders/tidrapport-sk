import { supabase } from '@/integrations/supabase/client';
import { assignmentChanges } from './project-filter';

export type ObjectActivity = {
  id: string;
  name: string;
  description: string | null;
  audience: string;
  is_object_default: boolean;
};

/** The activities the database accepts on objects and CIs, including the fallback used until any is chosen. */
export async function fetchObjectActivityIds(): Promise<Set<string>> {
  const { data, error } = await supabase.rpc('object_activity_ids');
  if (error) throw new Error('Kunde inte hämta standardaktiviteterna för objekt och CI. Försök igen.');
  return new Set(data ?? []);
}

/** Active activities with their standard mark, for the administrators' maintenance page. */
export async function fetchObjectActivities(): Promise<ObjectActivity[]> {
  const activities: ObjectActivity[] = [];
  while (true) {
    const { data, error } = await supabase.from('activities')
      .select('id, name, description, audience, is_object_default').eq('active', true)
      .order('name').order('id').range(activities.length, activities.length + 499);
    if (error) throw new Error('Kunde inte läsa aktiviteterna. Försök igen.');
    if (!data?.length) return activities;
    activities.push(...data);
  }
}

/** Writes only the activities whose standard mark changed. Adds before removing, so the list is never emptied in between. */
export async function saveObjectActivities(before: string[], after: string[]): Promise<void> {
  const { added, removed } = assignmentChanges(before, after);
  for (const [ids, isDefault] of [[added, true], [removed, false]] as const) {
    if (ids.length === 0) continue;
    const { data, error } = await supabase.from('activities').update({ is_object_default: isDefault }).in('id', ids).select('id');
    if (error || data?.length !== ids.length) throw new Error('Standardaktiviteterna kunde inte sparas. Ladda om sidan och försök igen.');
  }
}

interface ActivityRules {
  /** Activities allowed for the user's group. */
  allowedIds: ReadonlySet<string>;
  /** Activities allowed on objects and CIs. */
  objectActivityIds: ReadonlySet<string>;
  /** Projects each locked activity belongs to; an activity without projects is general. */
  linkedProjects: Record<string, ReadonlySet<string>>;
}

/** Mirrors the database rule for objects and adds the project locks for ordinary projects. */
export function isActivityAllowedForProject(
  activityId: string,
  project: { id: string; restrict_activities: boolean; is_object_project: boolean } | null,
  { allowedIds, objectActivityIds, linkedProjects }: ActivityRules,
): boolean {
  if (!allowedIds.has(activityId)) return false;
  if (project?.is_object_project) return objectActivityIds.has(activityId);
  const linked = linkedProjects[activityId];
  const isGeneral = !linked || linked.size === 0;
  if (isGeneral) return !project?.restrict_activities;
  return project !== null && linked.has(project.id);
}
