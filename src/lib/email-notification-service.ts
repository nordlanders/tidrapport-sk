import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export interface EmailNotificationResult {
  sent: number;
  failed: number;
}

/** Sends returned-week messages already queued by the database for the signed-in reviewer. */
export async function processReturnedEmailNotifications(): Promise<EmailNotificationResult> {
  const { data, error } = await supabase.functions.invoke<EmailNotificationResult>('email-notifications', {
    body: { action: 'process-returned' },
  });
  if (!error && data) return data;
  if (error instanceof FunctionsHttpError) {
    const answer: unknown = await error.context.json().catch(() => null);
    if (typeof answer === 'object' && answer !== null && 'error' in answer && typeof answer.error === 'string') {
      throw new Error(answer.error);
    }
  }
  throw new Error('E-postmeddelandet kunde inte skickas. Kontrollera inställningarna under E-postserver.');
}
