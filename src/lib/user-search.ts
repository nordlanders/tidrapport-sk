import { employmentTypeLabel } from './hourly-rates';

export interface UserSearchRow {
  full_name: string | null;
  email: string;
  organization_id: string | null;
  /** Organization the user asked for and an administrator has not confirmed yet. */
  requested_organization_id?: string | null;
  team_id: string | null;
  employment_type?: string | null;
  roles: readonly string[];
}

export interface SearchEntity {
  id: string;
  name: string;
}

const ROLE_SEARCH_LABELS: Record<string, readonly string[]> = {
  admin: ['Admin', 'Administratör'],
  employee: ['Medarbetare'],
  approver: ['Godkännare'],
  line_manager: ['Linjechef'],
  portfolio_manager: ['Projektportföljansvarig'],
  economy: ['Ekonomi'],
};

/** Shown on, and searchable for, users whose requested organization awaits an administrator. */
export const PENDING_ORGANIZATION_LABEL = 'Väntar på bekräftelse';

const SPECIAL_ROLES = ['admin', 'approver', 'line_manager', 'portfolio_manager', 'economy'];

function normalizeSearchValue(value: string): string {
  return value.trim().toLocaleLowerCase('sv-SE');
}

function roleSearchValues(roles: readonly string[]): string[] {
  const values = roles.flatMap((role) => [role, ...(ROLE_SEARCH_LABELS[role] ?? [])]);
  if (!roles.some((role) => SPECIAL_ROLES.includes(role))) values.push('Medarbetare', 'employee');
  return values;
}

/** Matches every search word against the person's visible identity, assignments and roles. */
export function filterUsers<T extends UserSearchRow>(
  users: readonly T[],
  query: string,
  organizations: readonly SearchEntity[],
  teams: readonly SearchEntity[],
): T[] {
  const terms = normalizeSearchValue(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [...users];

  const organizationNames = new Map(organizations.map((organization) => [organization.id, organization.name]));
  const teamNames = new Map(teams.map((team) => [team.id, team.name]));

  return users.filter((user) => {
    const values = [
      user.full_name ?? '',
      user.email,
      user.organization_id ? organizationNames.get(user.organization_id) ?? '' : '',
      user.team_id ? teamNames.get(user.team_id) ?? '' : '',
      ...(user.requested_organization_id
        ? [PENDING_ORGANIZATION_LABEL, organizationNames.get(user.requested_organization_id) ?? '']
        : []),
      employmentTypeLabel(user.employment_type),
      ...roleSearchValues(user.roles),
    ].map(normalizeSearchValue);

    return terms.every((term) => values.some((value) => value.includes(term)));
  });
}
