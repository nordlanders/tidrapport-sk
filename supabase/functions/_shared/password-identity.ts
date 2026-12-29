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