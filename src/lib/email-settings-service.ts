import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { toSmtpSecurity, type EmailSettings, type EmailSettingsForm } from './email-settings';

export async function fetchEmailSettings(): Promise<EmailSettings> {
  const { data, error } = await supabase.from('email_settings')
    .select('provider, sender_name, sender_address, smtp_host, smtp_port, smtp_security, smtp_username, password_changed_at').single();
  if (error) throw error;
  return {
    provider: data.provider === 'smtp' ? 'smtp' : 'lovable',
    senderName: data.sender_name ?? 'Tidrapportering',
    senderAddress: data.sender_address ?? '',
    host: data.smtp_host ?? '',
    port: data.smtp_port ?? 465,
    security: toSmtpSecurity(data.smtp_security),
    username: data.smtp_username ?? '',
    hasPassword: data.password_changed_at !== null,
  };
}

async function callEmailSettings<T>(body: Record<string, unknown>, fallback: string): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>('email-settings', { body });
  if (!error && data) return data;
  if (error instanceof FunctionsHttpError) {
    const answer: unknown = await error.context.json().catch(() => null);
    if (typeof answer === 'object' && answer !== null && 'error' in answer && typeof answer.error === 'string') throw new Error(answer.error);
  }
  throw new Error(fallback);
}

export async function saveEmailSettings(form: EmailSettingsForm): Promise<void> {
  const { provider, password, port, ...smtp } = form;
  await callEmailSettings(
    provider === 'lovable' ? { action: 'save', provider } : { action: 'save', provider, ...smtp, port: Number(port), ...(password ? { password } : {}) },
    'E-postinställningarna kunde inte sparas. Försök igen.',
  );
}

/** Sends a test to the signed-in administrator and returns the address it went to. */
export async function sendTestEmail(): Promise<string> {
  const { recipient } = await callEmailSettings<{ recipient: string }>({ action: 'test' }, 'Testmejlet kunde inte skickas. Försök igen.');
  return recipient;
}
