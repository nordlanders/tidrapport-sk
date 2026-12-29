import { describe, expect, it } from 'vitest';
import { canChangeLocalPassword, requiresLocalPasswordChange } from './password-identity';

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