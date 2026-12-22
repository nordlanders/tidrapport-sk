import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

export interface Caller {
  userId: string;
  /** Service-role client; use only after the caller has been verified. */
  admin: SupabaseClient;
}

/** Verifies the caller's session. Returns a ready error response when the caller is not signed in. */
export async function requireCaller(req: Request): Promise<Caller | Response> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const anonKey = Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'Inloggning krävs' }, 401);

  const callerClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data, error } = await callerClient.auth.getUser();
  if (error || !data.user) return json({ error: 'Ogiltig session' }, 401);
  return { userId: data.user.id, admin: createClient(supabaseUrl, serviceRoleKey, { global: { headers: { 'x-audit-actor': data.user.id } } }) };
}

export async function callerIsAdmin(caller: Caller): Promise<boolean> {
  const { data, error } = await caller.admin
    .from('user_roles').select('role').eq('user_id', caller.userId).eq('role', 'admin').maybeSingle();
  return !error && data !== null;
}
