import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { LOVABLE_EMAIL_NOT_READY_MESSAGE, smtpErrorMessage, type SmtpSecurity } from './email-config.ts';
import { open } from './secret-box.ts';
import { sendViaSmtp, type EmailMessage } from './smtp-client.ts';

/** The message is in Swedish and safe to show to an administrator. */
export class EmailDeliveryError extends Error {}

/** Sends one email through the mail server chosen under Konfigurationsdata. Every email the app sends goes through here. */
export async function sendAppEmail(admin: SupabaseClient, message: EmailMessage): Promise<void> {
  const { data, error } = await admin.from('email_settings')
    .select('provider, sender_name, sender_address, smtp_host, smtp_port, smtp_security, smtp_username, email_settings_credentials(password_ciphertext)')
    .single();
  if (error) throw new EmailDeliveryError('E-postinställningarna kunde inte läsas. Försök igen.');
  if (data.provider !== 'smtp') throw new EmailDeliveryError(LOVABLE_EMAIL_NOT_READY_MESSAGE);

  let password: string | null = null;
  if (data.smtp_username) {
    // One-to-one relation: an object, although the untyped client describes it as a list.
    const stored: unknown = data.email_settings_credentials;
    const row: unknown = Array.isArray(stored) ? stored[0] : stored;
    try {
      if (typeof row !== 'object' || row === null || !('password_ciphertext' in row)) throw new Error('No stored password');
      password = await open(String(row.password_ciphertext), Deno.env.get('EMAIL_SETTINGS_KEY') ?? '');
    } catch {
      throw new EmailDeliveryError('Det sparade lösenordet kunde inte läsas. Ange lösenordet till mailservern igen.');
    }
  }
  try {
    await sendViaSmtp({
      senderName: data.sender_name ?? '', senderAddress: data.sender_address, host: data.smtp_host,
      port: data.smtp_port, security: data.smtp_security as SmtpSecurity, username: data.smtp_username ?? '',
    }, password, message);
  } catch (failure) {
    throw new EmailDeliveryError(smtpErrorMessage(failure, data.smtp_port));
  }
}
