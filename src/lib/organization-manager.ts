export const NO_MANAGER = '__none__';

export interface OrganizationManager {
  id: string;
  full_name: string | null;
  email: string;
}

/** Uses the person's name when available and otherwise falls back to their email. */
export function organizationManagerLabel(manager: OrganizationManager): string {
  return manager.full_name?.trim() || manager.email;
}

export const LINE_MANAGER_REMOVED_MESSAGE = 'Rollen linjechef borttagen. Eventuella kopplingar som ansvarig chef för organisationer har tagits bort.';
