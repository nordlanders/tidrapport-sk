import { supabase } from '@/integrations/supabase/client';

/** The server checks both the subject's group and the caller's adjustment scope. */
export async function fetchSelectableActivities(userId: string) {
  const { data, error } = await supabase.rpc('selectable_activities', { _user_id: userId });
  if (error) throw new Error('Kunde inte hämta tillåtna aktiviteter. Försök igen.');
  return data ?? [];
}