import { supabase } from '@/integrations/supabase/client';

export interface UserActivity { lastSignInAt: string | null; usesSso: boolean }

interface UserActivityResponse {
  users?: Array<{ id: string; last_sign_in_at: string | null; uses_sso?: boolean }>;
  error?: string;
}

export async function fetchUserActivity(): Promise<Record<string, UserActivity>> {
  const { data, error } = await supabase.functions.invoke<UserActivityResponse>('admin-user-activity');
  if (error) throw new Error('Kunde inte hämta senaste inloggningar');
  if (data?.error) throw new Error(data.error);

  return Object.fromEntries(
    (data?.users ?? []).map((user) => [user.id, { lastSignInAt: user.last_sign_in_at, usesSso: user.uses_sso === true }]),
  );
}
