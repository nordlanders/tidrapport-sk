import { supabase } from '@/integrations/supabase/client';

interface UserActivityResponse {
  users?: Array<{ id: string; last_sign_in_at: string | null }>;
  error?: string;
}

export async function fetchUserLastSignIns(): Promise<Record<string, string | null>> {
  const { data, error } = await supabase.functions.invoke<UserActivityResponse>('admin-user-activity');
  if (error) throw new Error('Kunde inte hämta senaste inloggningar');
  if (data?.error) throw new Error(data.error);

  return Object.fromEntries(
    (data?.users ?? []).map((activity) => [activity.id, activity.last_sign_in_at]),
  );
}
