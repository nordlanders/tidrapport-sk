import { z } from 'npm:zod@3';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { EmailDeliveryError, sendAppEmail } from '../_shared/app-email.ts';
import { callerIsAdmin, json, requireCaller } from '../_shared/caller.ts';
import { smtpSettingsProblem } from '../_shared/email-config.ts';
import { seal } from '../_shared/secret-box.ts';

const line = (max: number) => z.string().trim().max(max).regex(/^[^\p{Cc}]*$/u);
const bodySchema = z.union([
  z.object({ action: z.literal('test') }),
  z.object({ action: z.literal('save'), provider: z.literal('lovable') }),
  z.object({
    action: z.literal('save'),
    provider: z.literal('smtp'),
    senderName: line(100),
    senderAddress: line(254),
    host: line(253),
    port: z.number().int(),
    security: z.enum(['tls', 'starttls', 'none']),
    username: line(254),
    // Left out to keep the stored password.
    password: z.string().min(1).max(500).optional(),
  }),
]);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const caller = await requireCaller(req);
    if (caller instanceof Response) return caller;
    if (!await callerIsAdmin(caller)) return json({ error: 'Endast administratörer kan hantera e-postinställningarna.' }, 403);

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Kontrollera uppgifterna och försök igen.' }, 400);
    const body = parsed.data;

    if (body.action === 'test') {
      // Only to the administrator's own address, so the function cannot be used to send mail to others.
      const { data, error } = await caller.admin.auth.admin.getUserById(caller.userId);
      const recipient = data.user?.email;
      if (error || !recipient) return json({ error: 'Din e-postadress kunde inte läsas.' }, 503);
      await sendAppEmail(caller.admin, {
        to: recipient,
        subject: 'Testmejl från Tidrapportering',
        text: 'Hej!\n\nDet här är ett testmejl från Tidrapportering. Att du har fått det betyder att inställningarna för utgående e-post fungerar.\n',
      });
      return json({ ok: true, recipient });
    }

    if (body.provider === 'lovable') {
      const { error } = await caller.admin.rpc('save_email_settings', { _provider: 'lovable' });
      return error ? json({ error: 'E-postinställningarna kunde inte sparas. Försök igen.' }, 500) : json({ ok: true });
    }

    const problem = smtpSettingsProblem(body);
    if (problem) return json({ error: problem }, 400);
    const { error } = await caller.admin.rpc('save_email_settings', {
      _provider: 'smtp', _sender_name: body.senderName, _sender_address: body.senderAddress, _host: body.host,
      _port: body.port, _security: body.security, _username: body.username,
      _password_ciphertext: body.username && body.password ? await seal(body.password, Deno.env.get('EMAIL_SETTINGS_KEY') ?? '') : null,
    });
    // 22023: a rule in save_email_settings, with a message written for the administrator.
    if (error?.code === '22023') return json({ error: error.message }, 400);
    if (error) return json({ error: 'E-postinställningarna kunde inte sparas. Försök igen.' }, 500);
    return json({ ok: true });
  } catch (error) {
    if (error instanceof EmailDeliveryError) return json({ error: error.message }, 502);
    return json({ error: 'Något gick fel på servern. Försök igen.' }, 500);
  }
});
