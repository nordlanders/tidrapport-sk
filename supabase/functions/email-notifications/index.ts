import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { z } from 'npm:zod@3';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { EmailDeliveryError, sendAppEmail } from '../_shared/app-email.ts';
import { json, requireCaller } from '../_shared/caller.ts';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';
import { buildEmailNotificationContent, type EmailNotificationKind } from '../_shared/email-notification-content.ts';

const bodySchema = z.object({ action: z.enum(['process-returned', 'weekly-reminders']) });

interface EmailNotificationRow {
  id: string;
  kind: EmailNotificationKind;
  recipient_user_id: string;
  reviewer_id: string | null;
  week_start: string;
  week_end: string;
}

interface DeliverySummary {
  sent: number;
  failed: number;
  error: string | null;
}

function serviceClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
}

function appUrl(): string | undefined {
  return Deno.env.get('APP_URL') ?? Deno.env.get('PUBLIC_APP_URL') ?? undefined;
}

async function claimNotifications(
  admin: SupabaseClient,
  kind: EmailNotificationKind | null,
  reviewer: string | null,
): Promise<EmailNotificationRow[]> {
  const { data, error } = await admin.rpc('claim_email_notifications', { _limit: 50, _kind: kind, _reviewer: reviewer });
  if (error) throw new Error('E-postkön kunde inte läsas.');
  return (data ?? []) as unknown as EmailNotificationRow[];
}

async function latestReturnComment(admin: SupabaseClient, row: EmailNotificationRow): Promise<string | undefined> {
  const { data: entries, error: entriesError } = await admin.from('time_entries')
    .select('id')
    .eq('user_id', row.recipient_user_id)
    .gte('entry_date', row.week_start)
    .lte('entry_date', row.week_end)
    .eq('status', 'returned');
  if (entriesError || !entries?.length) return undefined;
  const ids = entries.map((entry) => entry.id);
  const { data, error } = await admin.from('timesheet_comments')
    .select('comment')
    .in('time_entry_id', ids)
    .order('created_at', { ascending: false })
    .limit(1);
  return error || !data?.length ? undefined : data[0].comment;
}

async function messageFor(admin: SupabaseClient, row: EmailNotificationRow) {
  const { data: recipient, error } = await admin.from('profiles')
    .select('full_name, email')
    .eq('id', row.recipient_user_id)
    .single();
  if (error || !recipient?.email) throw new EmailDeliveryError('Mottagarens e-postadress kunde inte läsas.');

  let reviewerName: string | undefined;
  if (row.reviewer_id) {
    const { data: reviewer } = await admin.from('profiles').select('full_name, email').eq('id', row.reviewer_id).maybeSingle();
    reviewerName = reviewer?.full_name?.trim() || reviewer?.email || undefined;
  }
  const comment = row.kind === 'week_returned' ? await latestReturnComment(admin, row) : undefined;
  return {
    to: recipient.email,
    ...buildEmailNotificationContent({
      kind: row.kind,
      recipientName: recipient.full_name?.trim() || recipient.email,
      weekStart: row.week_start,
      weekEnd: row.week_end,
      reviewerName,
      comment,
      appUrl: appUrl(),
    }),
  };
}

function safeError(error: unknown): string {
  return error instanceof EmailDeliveryError ? error.message : 'E-postmeddelandet kunde inte skickas. Försök igen.';
}

async function deliverPending(
  admin: SupabaseClient,
  kind: EmailNotificationKind | null,
  reviewer: string | null,
  maxBatches: number,
): Promise<DeliverySummary> {
  const summary: DeliverySummary = { sent: 0, failed: 0, error: null };
  for (let batch = 0; batch < maxBatches; batch += 1) {
    const rows = await claimNotifications(admin, kind, reviewer);
    if (!rows.length) break;
    for (const row of rows) {
      try {
        await sendAppEmail(admin, await messageFor(admin, row));
        const { error } = await admin.from('email_notifications').update({
          sent_at: new Date().toISOString(), processing_at: null, last_error: null,
        }).eq('id', row.id);
        if (error) throw new Error('E-poststatusen kunde inte sparas.');
        summary.sent += 1;
      } catch (error) {
        const message = safeError(error);
        summary.failed += 1;
        summary.error ??= message;
        // Keep the attempt timestamp: a failure is retried after ten minutes, not immediately in the next batch.
        await admin.from('email_notifications').update({ last_error: message }).eq('id', row.id);
      }
    }
  }
  return summary;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Ogiltig förfrågan.' }, 400);

    if (parsed.data.action === 'weekly-reminders') {
      const authFailure = authenticateCronRequest(req);
      if (authFailure) return authFailure;
      const admin = serviceClient();
      const { data: queued, error } = await admin.rpc('queue_due_weekly_email_reminders');
      if (error) return json({ error: 'Påminnelserna kunde inte skapas.' }, 500);
      const result = await deliverPending(admin, null, null, 10);
      return json({ ok: result.failed === 0, queued: Number(queued ?? 0), ...result });
    }

    const caller = await requireCaller(req);
    if (caller instanceof Response) return caller;
    const result = await deliverPending(caller.admin, 'week_returned', caller.userId, 2);
    return json({ ok: result.failed === 0, ...result });
  } catch {
    return json({ error: 'E-postmeddelandena kunde inte hanteras. Försök igen.' }, 500);
  }
});
