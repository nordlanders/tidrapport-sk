import { z } from 'npm:zod@3';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { json, requireCaller } from '../_shared/caller.ts';
import { canChangeLocalPassword, EXTERNAL_PASSWORD_MESSAGE } from '../_shared/password-identity.ts';

// Same rules as the form; the server decides.
const bodySchema = z.object({
  password: z.string()
    .min(12, 'Lösenordet måste vara minst 12 tecken')
    .max(72, 'Lösenordet får inte vara längre än 72 tecken')
    .regex(/[A-ZÅÄÖ]/, 'Lösenordet måste innehålla minst en versal (A-Z)')
    .regex(/[a-zåäö]/, 'Lösenordet måste innehålla minst en gemen (a-z)')
    .regex(/[0-9]/, 'Lösenordet måste innehålla minst en siffra')
    .regex(/[^A-Za-zÅÄÖåäö0-9]/, 'Lösenordet måste innehålla minst ett specialtecken'),
});

// Changes the caller's own password and only then clears the forced-change flag,
// which the database refuses to change from the browser.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const caller = await requireCaller(req);
    if (caller instanceof Response) return caller;

    // Read the verified account on the server; never trust a provider supplied by the browser.
    const { data: account, error: accountError } = await caller.admin.auth.admin.getUserById(caller.userId);
    if (accountError || !account.user) return json({ error: 'Kontots inloggningssätt kunde inte kontrolleras. Försök igen.' }, 503);
    if (!canChangeLocalPassword(account.user)) return json({ error: EXTERNAL_PASSWORD_MESSAGE }, 403);

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return json({ error: parsed.error.issues[0]?.message ?? 'Ogiltigt lösenord' }, 400);
    }

    const { error: passwordError } = await caller.admin.auth.admin.updateUserById(caller.userId, {
      password: parsed.data.password,
    });
    if (passwordError) return json({ error: 'Lösenordet kunde inte uppdateras. Välj ett annat lösenord och försök igen.' }, 400);

    const { error: profileError } = await caller.admin
      .from('profiles').update({ must_change_password: false }).eq('id', caller.userId);
    if (profileError) return json({ error: 'Lösenordet är bytt, men kontot kunde inte låsas upp. Försök igen.' }, 500);

    return json({ ok: true });
  } catch {
    return json({ error: 'Lösenordet kunde inte uppdateras' }, 500);
  }
});
