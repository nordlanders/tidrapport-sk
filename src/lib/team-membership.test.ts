import { describe, expect, it } from 'vitest';
import { canAssignTeam, lineManagerAssignedMessage } from './team-membership';

describe('team membership', () => {
  it('allows employees and other non-manager roles to belong to a team', () => {
    expect(canAssignTeam(['employee'])).toBe(true);
    expect(canAssignTeam(['admin', 'approver'])).toBe(true);
  });

  it('never allows a line manager to belong to a team', () => {
    expect(canAssignTeam(['employee', 'line_manager'])).toBe(false);
  });

  it('explains when assigning the manager role removes a team', () => {
    expect(lineManagerAssignedMessage(true)).toContain('teamtillhörigheten togs bort');
    expect(lineManagerAssignedMessage(false)).toBe('Rollen linjechef tilldelad');
  });
});
