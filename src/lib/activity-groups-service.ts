import { supabase } from '@/integrations/supabase/client';

/** The server checks both the subject's group and the caller's adjustment scope. */
export async function fetchSelectableActivities(userId: string) {
  const { data, error } = await supabase.rpc('selectable_activities', { _user_id: userId });
  if (error) throw new Error('Kunde inte hämta tillåtna aktiviteter. Försök igen.');
  return data ?? [];
}

export interface ActivityOption { id: string; name: string }

/** Adds the time owner's choices to the activities the caller can read directly, sorted by name. */
export function mergeActivityOptions(visible: ActivityOption[], selectable: ActivityOption[]): ActivityOption[] {
  const byId = new Map([...visible, ...selectable].map(({ id, name }) => [id, { id, name }]));
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'sv'));
}
