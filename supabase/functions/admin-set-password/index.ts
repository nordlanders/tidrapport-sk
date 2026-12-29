import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { canChangeLocalPassword, EXTERNAL_PASSWORD_MESSAGE } from '../_shared/password-identity.ts';

interface RequestBody {
  user_id?: unknown;
  new_password?: unknown;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const anonKey = Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Verify caller using their JWT
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await callerClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Invalid session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const callerId = userData.user.id;

    // Admin-klient med service role för rollkontroll + uppdatering
    // The audit log attributes this function's writes to the verified caller.
    const admin = createClient(supabaseUrl, serviceRoleKey, { global: { headers: { 'x-audit-actor': callerId } } });

    const { data: roleRow, error: roleErr } = await admin
      .from('user_roles')
      .select('role')
      .eq('user_id', callerId)
      .eq('role', 'admin')
      .maybeSingle();
    if (roleErr || !roleRow) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = (await req.json().catch(() => ({}))) as RequestBody;
    const targetId = typeof body.user_id === 'string' ? body.user_id : '';
    const newPassword = typeof body.new_password === 'string' ? body.new_password : '';

    if (!targetId) {
      return new Response(JSON.stringify({ error: 'user_id krävs' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (newPassword.length < 12) {
      return new Response(
        JSON.stringify({ error: 'Lösenordet måste vara minst 12 tecken' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const { data: target, error: targetError } = await admin.auth.admin.getUserById(targetId);
    if (targetError || !target.user) {
      return new Response(JSON.stringify({ error: 'Kontots inloggningssätt kunde inte kontrolleras.' }), {
        status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!canChangeLocalPassword(target.user)) {
      return new Response(JSON.stringify({ error: EXTERNAL_PASSWORD_MESSAGE }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { error: updateErr } = await admin.auth.admin.updateUserById(targetId, {
      password: newPassword,
    });
    if (updateErr) {
      return new Response(JSON.stringify({ error: updateErr.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Tvinga byte vid nästa inloggning
    const { error: profileErr } = await admin
      .from('profiles')
      .update({ must_change_password: true })
      .eq('id', targetId);
    if (profileErr) {
      console.error('admin-set-password: profile update failed', profileErr);
      return new Response(JSON.stringify({ error: 'Lösenordet ändrades, men kravet på lösenordsbyte kunde inte sparas.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
