import { z } from 'npm:zod@3';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { callerIsAdmin, json, requireCaller } from '../_shared/caller.ts';
import { MANUALS } from './manuals.ts';

const bodySchema = z.object({ manual: z.enum(['user', 'admin']) });

// Serves the manuals to signed-in users; the admin manual only to administrators.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const caller = await requireCaller(req);
    if (caller instanceof Response) return caller;

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Ogiltig begäran', fields: parsed.error.flatten().fieldErrors }, 400);

    if (parsed.data.manual === 'admin' && !(await callerIsAdmin(caller))) {
      return json({ error: 'Åtkomst nekad' }, 403);
    }
    return json({ cards: MANUALS[parsed.data.manual] });
  } catch {
    return json({ error: 'Manualen kunde inte hämtas' }, 500);
  }
});
