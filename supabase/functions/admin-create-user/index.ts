import { z } from 'npm:zod@3';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { callerIsAdmin, json, requireCaller } from '../_shared/caller.ts';

const bodySchema = z.object({
  email: z.string().trim().email('Giltig e-post krävs').max(255, 'E-postadressen är för lång'),
  full_name: z.string().trim().min(1, 'Namn krävs').max(200, 'Namnet är för långt'),
  password: z.string()
    .min(12, 'Lösenord måste vara minst 12 tecken')
    .max(72, 'Lösenordet får inte vara längre än 72 tecken'),
  organization_id: z.string().uuid('Ogiltig organisation').nullish(),
});

// Creates a user on behalf of an administrator. Responses carry only fixed,
// user-facing messages; database and auth error details stay in the server log.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const caller = await requireCaller(req);
    if (caller instanceof Response) return caller;
    if (!(await callerIsAdmin(caller))) return json({ error: 'Behörighet saknas' }, 403);

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return json({ error: parsed.error.issues[0]?.message ?? 'Ogiltiga uppgifter' }, 400);
    }
    const { email, full_name: fullName, password } = parsed.data;
    const organizationId = parsed.data.organization_id ?? null;

    // Verify the organization before the account exists, so a bad value
    // neither reaches the database constraint nor leaves a half-created user.
    if (organizationId) {
      const { data: organization, error: organizationError } = await caller.admin
        .from('organizations').select('id').eq('id', organizationId).maybeSingle();
      if (organizationError) {
        console.error('admin-create-user: organization lookup failed', organizationError);
        return json({ error: 'Kunde inte skapa användaren. Försök igen.' }, 500);
      }
      if (!organization) return json({ error: 'Den valda organisationen finns inte' }, 400);
    }

    const { data: created, error: createError } = await caller.admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
      // Lets the audit log name the administrator instead of "System"; clients cannot set app metadata.
      app_metadata: { audit_actor: caller.userId },
    });
    if (createError || !created?.user) {
      console.error('admin-create-user: account creation failed', createError);
      const alreadyRegistered = createError?.status === 422 || createError?.code === 'email_exists';
      return json({
        error: alreadyRegistered
          ? 'Det finns redan en användare med den e-postadressen'
          : 'Kunde inte skapa användaren. Kontrollera uppgifterna och försök igen.',
      }, 400);
    }

    const newId = created.user.id;

    // The profile is created by the handle_new_user trigger; set organization and force a password change.
    const { error: profileError } = await caller.admin
      .from('profiles')
      .update({ organization_id: organizationId, must_change_password: true, full_name: fullName })
      .eq('id', newId);
    if (profileError) {
      console.error('admin-create-user: profile update failed', profileError);
      return json({
        error: 'Användaren skapades, men organisation och krav på lösenordsbyte kunde inte sparas. Kontrollera användaren i listan.',
      }, 500);
    }

    return json({ ok: true, user_id: newId });
  } catch (err) {
    console.error('admin-create-user: unexpected error', err);
    return json({ error: 'Ett oväntat fel inträffade. Försök igen.' }, 500);
  }
});
