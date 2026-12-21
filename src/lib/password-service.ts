import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

const FALLBACK_MESSAGE = 'Lösenordet kunde inte uppdateras';

/** Changes the signed-in user's password on the server, which also lifts a forced password change. */
export async function changeOwnPassword(password: string): Promise<void> {
  const { error } = await supabase.functions.invoke<{ ok: boolean }>('change-password', { body: { password } });
  if (!error) return;
  if (error instanceof FunctionsHttpError) {
    const body: unknown = await error.context.json().catch(() => null);
    if (typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string') {
      throw new Error(body.error);
    }
  }
  throw new Error(FALLBACK_MESSAGE);
}
