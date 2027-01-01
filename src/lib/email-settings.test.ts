import { describe, expect, it } from 'vitest';
import { emailFormProblem, needsPassword, portForSecurity, smtpErrorMessage, smtpTransportOptions, toEmailForm, type EmailSettings } from './email-settings';

const saved: EmailSettings = {
  provider: 'smtp', senderName: 'Tidrapportering', senderAddress: 'tid@example.se', host: 'mail.example.se', port: 465,
  security: 'tls', username: 'tid', hasPassword: true,
};
const form = toEmailForm(saved);

describe('outgoing email settings', () => {
  it('keeps the stored password for the same server, port and user', () => {
    expect(emailFormProblem({ ...form, senderName: 'Nytt namn' }, saved)).toBeNull();
  });
  it('asks for the password again when it would go to another server, port or user', () => {
    for (const change of [{ host: 'annan.example.se' }, { port: '587' }, { username: 'annan' }]) {
      expect(needsPassword({ ...form, ...change }, saved)).toBe(true);
      expect(emailFormProblem({ ...form, ...change }, saved)).toBe('Ange lösenordet till mailservern.');
      expect(emailFormProblem({ ...form, ...change, password: 'nytt' }, saved)).toBeNull();
    }
  });
  it('needs no password for a server without sign-in', () => {
    expect(emailFormProblem({ ...form, username: '', security: 'none', port: '25' }, { ...saved, hasPassword: false })).toBeNull();
  });
  it('refuses to send a password without encryption', () => {
    expect(emailFormProblem({ ...form, security: 'none', password: 'x' }, saved)).toBe('Inloggning på mailservern kräver krypterad anslutning.');
  });
  it('rejects incomplete server details', () => {
    expect(emailFormProblem({ ...form, senderAddress: 'tid' }, saved)).not.toBeNull();
    expect(emailFormProblem({ ...form, host: 'https://mail.example.se' }, saved)).not.toBeNull();
    for (const port of ['', '0', '70000', '4,5']) expect(emailFormProblem({ ...form, port }, saved)).not.toBeNull();
  });
  it('asks for nothing when Lovable is chosen', () => {
    expect(emailFormProblem({ ...form, provider: 'lovable', host: '', senderAddress: '' }, saved)).toBeNull();
  });
  it('follows the usual port but keeps a chosen one', () => {
    expect(portForSecurity('465', 'starttls')).toBe('587');
    expect(portForSecurity('2525', 'starttls')).toBe('2525');
  });
  it('explains a failed connection on a port that is blocked when hosted by Lovable', () => {
    const timeout = Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' });
    expect(smtpErrorMessage(timeout, 25)).toContain('går inte att nå när appen körs hos Lovable');
    expect(smtpErrorMessage(timeout, 587)).not.toContain('Port 25');
  });
  it('never falls back to an unencrypted connection when encryption is chosen', () => {
    expect(smtpTransportOptions({ ...saved, security: 'tls' }, 'x')).toMatchObject({ secure: true, ignoreTLS: false });
    expect(smtpTransportOptions({ ...saved, security: 'starttls' }, 'x')).toMatchObject({ secure: false, requireTLS: true });
  });
});
