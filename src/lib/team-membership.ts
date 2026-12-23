export const NO_TEAM = '__none__';

/** Line managers never belong to a team, regardless of any other roles they hold. */
export function canAssignTeam(roles: readonly string[]): boolean {
  return !roles.includes('line_manager');
}

export function lineManagerAssignedMessage(hadTeam: boolean): string {
  return hadTeam
    ? 'Rollen linjechef tilldelad. Den tidigare teamtillhörigheten togs bort.'
    : 'Rollen linjechef tilldelad';
}
