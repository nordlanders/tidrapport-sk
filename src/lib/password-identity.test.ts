import { describe, expect, it } from 'vitest';
import { canAdminSetPassword, canChangeLocalPassword, hasExternalSignIn, requiresLocalPasswordChange } from './password-identity';

describe('local password eligibility', () => {
  it('does not force Microsoft-only accounts to change an app password', () => {
    expect(requiresLocalPasswordChange({ identities: [{ provider: 'azure' }] }, true)).toBe(false);
  });
  it('preserves forced changes for local accounts only while pending', () => {
    const account = { identities: [{ provider: 'email' }] };
    expect(requiresLocalPasswordChange(account, true)).toBe(true);
    expect(requiresLocalPasswordChange(account, false)).toBe(false);
  });
  it('rejects a Microsoft-only account', () => {
    expect(canChangeLocalPassword({ identities: [{ provider: 'azure' }] })).toBe(false);
  });
  it('permits an email account, including imported accounts', () => {
    expect(canChangeLocalPassword({ identities: [{ provider: 'email' }] })).toBe(true);
  });
  it('preserves the local password for linked email and Microsoft accounts', () => {
    expect(canChangeLocalPassword({ identities: [{ provider: 'azure' }, { provider: 'email' }] })).toBe(true);
  });
  it('fails closed when identities are missing', () => {
    expect(canChangeLocalPassword({})).toBe(false);
    expect(canChangeLocalPassword(null)).toBe(false);
    expect(canChangeLocalPassword({ identities: [] })).toBe(false);
  });
});

describe('passwords set by an administrator', () => {
  const email = { provider: 'email' };
  it('are allowed only for accounts that have never used SSO', () => {
    expect(canAdminSetPassword({ identities: [email], app_metadata: { provider: 'email', providers: ['email'] } })).toBe(true);
    expect(canAdminSetPassword({ identities: [{ provider: 'azure' }] })).toBe(false);
    expect(canAdminSetPassword({ identities: [email, { provider: 'azure' }] })).toBe(false);
    expect(canAdminSetPassword({ identities: [email, { provider: 'sso:7d5c' }] })).toBe(false);
  });
  it('recognise SSO from the account providers when identities are left out', () => {
    expect(hasExternalSignIn({ app_metadata: { provider: 'email', providers: ['email', 'azure'] } })).toBe(true);
    expect(hasExternalSignIn({ app_metadata: { provider: 'email', providers: ['email'] } })).toBe(false);
  });
  it('are refused when the sign-in method is unknown', () => {
    expect(canAdminSetPassword({})).toBe(false);
  });
});
