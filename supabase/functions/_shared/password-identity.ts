interface PasswordAccount {
  identities?: ReadonlyArray<{ provider: string }>;
}

/** Only a linked email identity permits a local password; missing identity data fails closed. */
export function canChangeLocalPassword(account: PasswordAccount | null | undefined): boolean {
  return account?.identities?.some((identity) => identity.provider === 'email') === true;
}

export function requiresLocalPasswordChange(account: PasswordAccount | null | undefined, pending: unknown): boolean {
  return pending === true && canChangeLocalPassword(account);
}

export const EXTERNAL_PASSWORD_MESSAGE = 'Du loggar in med Microsoft eller en annan extern inloggning. Hantera ditt lösenord hos din inloggningsleverantör, inte i Tidrapportering.';

interface SignInAccount extends PasswordAccount {
  app_metadata?: { provider?: string; providers?: string[] };
}

/** True once an account has signed in through SSO, also when it has an email identity too. */
export function hasExternalSignIn(account: SignInAccount): boolean {
  const providers = [
    ...(account.identities ?? []).map((identity) => identity.provider),
    ...(account.app_metadata?.providers ?? []),
    account.app_metadata?.provider,
  ];
  return providers.some((provider) => !!provider && provider !== 'email');
}

/** Administrators may set a password only for accounts that have never used SSO. */
export const canAdminSetPassword = (account: SignInAccount): boolean =>
  canChangeLocalPassword(account) && !hasExternalSignIn(account);

export const SSO_PASSWORD_MESSAGE = 'Användaren loggar in med SSO. Lösenordet hanteras hos inloggningsleverantören och kan inte sättas här.';
