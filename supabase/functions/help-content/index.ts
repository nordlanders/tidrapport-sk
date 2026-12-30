import { z } from 'npm:zod@3';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { json, requireCaller, type Caller } from '../_shared/caller.ts';
import { canReadManual, MANUAL_KINDS, type ManualReader } from '../_shared/manual-access.ts';
import { MANUALS } from './manuals.ts';

const bodySchema = z.object({ manual: z.enum(MANUAL_KINDS) });

async function loadReader({ userId, admin }: Caller): Promise<ManualReader> {
  const [roles, deputy] = await Promise.all([
    admin.from('user_roles').select('role').eq('user_id', userId),
    admin.rpc('is_active_deputy', { _user_id: userId }),
  ]);
  if (roles.error) throw roles.error;
  if (deputy.error) throw deputy.error;
  return { roles: (roles.data ?? []).map((row) => String(row.role)), isDeputy: deputy.data === true };
}

// Serves the manuals to signed-in users; each role manual only to those who hold the role.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const caller = await requireCaller(req);
    if (caller instanceof Response) return caller;

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Ogiltig begäran', fields: parsed.error.flatten().fieldErrors }, 400);

    const { manual } = parsed.data;
    if (manual !== 'user' && !canReadManual(manual, await loadReader(caller))) {
      return json({ error: 'Åtkomst nekad' }, 403);
    }
    return json({ cards: MANUALS[manual] });
  } catch {
    return json({ error: 'Manualen kunde inte hämtas' }, 500);
  }
});
