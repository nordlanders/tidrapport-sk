import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { json } from '../_shared/caller.ts';
import { generateImportPassword, normalizeImportText, validateImportUser, type ImportResult } from '../_shared/user-import.ts';
const bodySchema = z.object({ dryRun: z.boolean(), rows: z.array(z.object({
  rowNumber: z.number().int().min(2), fullName: z.string().trim().min(1).max(200), email: z.string().trim().email().max(255),
  organizationId: z.string().uuid(), role: z.enum(['employee', 'line_manager', 'approver']),
})).min(1).max(100) });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Metoden stöds inte' }, 405);
  try {
    const authorization = req.headers.get('Authorization') ?? '';
    if (!authorization.startsWith('Bearer ')) return json({ error: 'Inloggning krävs' }, 401);
    const url = Deno.env.get('SUPABASE_URL') ?? '';
    const callerClient = createClient(url, Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: authorization } } });
    const { data: identity, error: identityError } = await callerClient.auth.getUser();
    if (identityError || !identity.user) return json({ error: 'Ogiltig session' }, 401);
    const { data: isAdmin, error: roleError } = await callerClient.rpc('has_role', { _user_id: identity.user.id, _role: 'admin' });
    if (roleError || isAdmin !== true) return json({ error: 'Behörighet saknas' }, 403);
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Ogiltig import. Kontrollera namn, e-post, organisation och roll (högst 100 rader).' }, 400);
    const { rows, dryRun } = parsed.data;
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { global: { headers: { 'x-audit-actor': identity.user.id } } });
    const { data: organizations, error: orgError } = await admin.from('organizations').select('id').in('id', [...new Set(rows.map(row => row.organizationId))]);
    if (orgError) return json({ error: 'Kunde inte kontrollera organisationerna' }, 500);
    const organizationIds = new Set((organizations ?? []).map(org => org.id));
    const results: ImportResult[] = [];
    for (const input of rows) {
      const row = { ...input, email: normalizeImportText(input.email) };
      const result = (status: ImportResult['status'], message: string, password?: string): ImportResult => ({ rowNumber: row.rowNumber, email: row.email, status, message, ...(password ? { password } : {}) });
      const invalid = validateImportUser(row);
      if (invalid || !organizationIds.has(row.organizationId)) { results.push(result('error', invalid ?? 'Organisationen finns inte')); continue; }
      if (rows.filter(other => normalizeImportText(other.email) === row.email).length > 1) { results.push(result('error', 'E-postadressen förekommer flera gånger')); continue; }
      const { data: existing, error: existingError } = await admin.from('profiles').select('id').ilike('email', row.email.replace(/[\\%_]/g, '\\$&')).limit(1);
      if (existingError) { results.push(result('error', 'Kunde inte kontrollera användaren')); continue; }
      if (existing?.length) { results.push(result('skipped', 'Användaren finns redan. Inga uppgifter ändrades.')); continue; }
      if (dryRun) { results.push(result('ready', 'Redo att importera')); continue; }
      const password = generateImportPassword();
      const { data: created, error: createError } = await admin.auth.admin.createUser({ email: row.email, password, email_confirm: true, user_metadata: { full_name: row.fullName }, app_metadata: { audit_actor: identity.user.id } });
      if (createError || !created.user) {
        results.push(result(createError?.code === 'email_exists' ? 'skipped' : 'error', createError?.code === 'email_exists' ? 'Användaren finns redan. Inga uppgifter ändrades.' : 'Kunde inte skapa kontot. Kontrollera användarlistan.')); continue;
      }
      const userId = created.user.id;
      const { data: profile, error: profileError } = await admin.from('profiles').update({ full_name: row.fullName, organization_id: row.organizationId, must_change_password: true }).eq('id', userId).select('id').single();
      const { error: assignmentError } = profileError || !profile ? { error: profileError ?? new Error('Missing profile') }
        : await admin.from('user_roles').upsert({ user_id: userId, role: row.role }, { onConflict: 'user_id,role' });
      if (profileError || !profile || assignmentError) {
        const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
        results.push(result('error', cleanupError ? 'Kontot skapades delvis. Administratören måste kontrollera det i användarlistan.' : 'Kunde inte spara användarens uppgifter. Kontot togs bort.')); continue;
      }
      results.push(result('created', 'Skapad. Lösenordsbyte krävs vid första inloggningen.', password));
    }
    return json({ results });
  } catch {
    return json({ error: 'Importen avbröts. Kontrollera användarlistan innan du försöker igen.' }, 500);
  }
});
