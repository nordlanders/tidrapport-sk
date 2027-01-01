import {
  SMTP_SECURITY_OPTIONS, smtpSettingsProblem, type EmailProvider, type SmtpSecurity, type SmtpSettings,
} from '../../supabase/functions/_shared/email-config';

export {
  hostedPortNote, LOVABLE_EMAIL_NOT_READY_MESSAGE, LOVABLE_EMAIL_READY, SMTP_SECURITY_OPTIONS, smtpErrorMessage, smtpSettingsProblem, smtpTransportOptions,
} from '../../supabase/functions/_shared/email-config';
export type { EmailProvider, SmtpSecurity, SmtpSettings } from '../../supabase/functions/_shared/email-config';

/** The saved choice. The password is never sent to the browser, only whether one is stored. */
export interface EmailSettings extends SmtpSettings { provider: EmailProvider; hasPassword: boolean }

export interface EmailSettingsForm extends Omit<SmtpSettings, 'port'> { provider: EmailProvider; port: string; password: string }

export const toSmtpSecurity = (value: string | null): SmtpSecurity =>
  SMTP_SECURITY_OPTIONS.find((option) => option.value === value)?.value ?? 'tls';

export const smtpSecurityLabel = (value: string): string =>
  SMTP_SECURITY_OPTIONS.find((option) => option.value === value)?.label ?? value;

export const emailProviderLabel = (value: string): string => (value === 'smtp' ? 'Egen mailserver' : 'Lovables e-post');

export const toEmailForm = ({ hasPassword: _hasPassword, port, ...settings }: EmailSettings): EmailSettingsForm =>
  ({ ...settings, port: String(port), password: '' });

/** Follows the encryption choice to its usual port, but leaves a port the administrator picked. */
export function portForSecurity(port: string, security: SmtpSecurity): string {
  const isUsualPort = !port || SMTP_SECURITY_OPTIONS.some((option) => String(option.port) === port);
  return isUsualPort ? String(SMTP_SECURITY_OPTIONS.find((option) => option.value === security)?.port ?? port) : port;
}

/** True when a stored password can no longer be used, because it would be sent to another server or account. */
export const needsPassword = (form: EmailSettingsForm, saved: EmailSettings): boolean =>
  form.username.trim() !== '' && (!saved.hasPassword
    || form.host.trim().toLowerCase() !== saved.host || Number(form.port) !== saved.port || form.username.trim() !== saved.username);

export function emailFormProblem(form: EmailSettingsForm, saved: EmailSettings): string | null {
  if (form.provider === 'lovable') return null;
  const problem = smtpSettingsProblem({ ...form, port: /^\d+$/.test(form.port.trim()) ? Number(form.port) : NaN });
  if (problem) return problem;
  return needsPassword(form, saved) && !form.password ? 'Ange lösenordet till mailservern.' : null;
}
