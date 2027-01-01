// Rules for outgoing email, shared by the server functions and the settings page. No imports, so both can load it.

export type EmailProvider = 'lovable' | 'smtp';
export type SmtpSecurity = 'tls' | 'starttls' | 'none';

export const SMTP_SECURITY_OPTIONS: readonly { value: SmtpSecurity; label: string; port: number }[] = [
  { value: 'tls', label: 'TLS från start', port: 465 },
  { value: 'starttls', label: 'STARTTLS', port: 587 },
  { value: 'none', label: 'Ingen kryptering', port: 25 },
];

/** Port 25 cannot be reached from Lovable's servers (465 and 587 can, checked 2027-01-01). A separate installation can use it. */
export const hostedPortNote = (port: number): string | null => (port === 25
  ? 'Port 25 går inte att nå när appen körs hos Lovable. Använd port 465 eller 587 där. I en egen installation fungerar port 25 om nätverket tillåter det.'
  : null);

/** Lovable's email needs a sender domain that has not been connected to this installation yet. */
export const LOVABLE_EMAIL_READY: boolean = false;
export const LOVABLE_EMAIL_NOT_READY_MESSAGE =
  'Lovables e-post är inte uppsatt ännu. Den behöver en egen e-postdomän innan några mejl kan skickas.';

export interface SmtpSettings {
  senderName: string;
  senderAddress: string;
  host: string;
  port: number;
  security: SmtpSecurity;
  username: string;
}

/** Returns what is wrong with the settings in Swedish, or null when they can be saved. The database has the same rules. */
export function smtpSettingsProblem(settings: SmtpSettings): string | null {
  if (!/^[^\s@<>",;]+@[^\s@<>",;]+$/.test(settings.senderAddress.trim())) return 'Ange en giltig avsändaradress.';
  if (!/^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$/.test(settings.host.trim())) {
    return 'Ange mailserverns namn eller IP-adress, utan http:// och port.';
  }
  if (!Number.isInteger(settings.port) || settings.port < 1 || settings.port > 65535) return 'Ange en port mellan 1 och 65535.';
  if (settings.security === 'none' && settings.username.trim()) return 'Inloggning på mailservern kräver krypterad anslutning.';
  return null;
}

/** Connection options for the SMTP client. Certificates are always verified. */
export function smtpTransportOptions(settings: Pick<SmtpSettings, 'host' | 'port' | 'security' | 'username'>, password: string | null) {
  return {
    host: settings.host,
    port: settings.port,
    secure: settings.security === 'tls',
    requireTLS: settings.security === 'starttls',
    ignoreTLS: settings.security === 'none',
    ...(settings.username ? { auth: { user: settings.username, pass: password ?? '' } } : {}),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  };
}

/** Explains a failed delivery without repeating the raw server error. */
export function smtpErrorMessage(error: unknown, port?: number): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  const text = error instanceof Error ? error.message : '';
  if (/certificate|self.signed|UnknownIssuer|NotValidForName/i.test(text)) {
    return 'Mailserverns certifikat kunde inte verifieras. Kontrollera servernamnet och att certifikatet är utfärdat av en betrodd utfärdare.';
  }
  if (code === 'EAUTH') return 'Mailservern godkände inte användarnamnet eller lösenordet.';
  if (code === 'EDNS' || code === 'ENOTFOUND' || /ENOTFOUND|failed to lookup/i.test(text)) return 'Mailservern hittades inte. Kontrollera servernamnet.';
  if (code === 'ETLS') return 'Mailservern kunde inte starta en krypterad anslutning. Prova ett annat val för kryptering.';
  if (code === 'EENVELOPE') return 'Mailservern nekade avsändaren eller mottagaren. Kontrollera avsändaradressen.';
  if (code === 'ETIMEDOUT' || code === 'ECONNECTION' || code === 'ECONNREFUSED' || code === 'ESOCKET') {
    const note = port === undefined ? null : hostedPortNote(port);
    return note ? `Det gick inte att ansluta till mailservern. ${note}`
      : 'Det gick inte att ansluta till mailservern. Kontrollera server, port och kryptering, och att servern går att nå härifrån.';
  }
  return 'Mailservern kunde inte ta emot mejlet. Kontrollera inställningarna och försök igen.';
}
