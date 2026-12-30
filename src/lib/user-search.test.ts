import { describe, expect, it } from 'vitest';
import { filterUsers, type UserSearchRow } from './user-search';

const organizations = [
  { id: 'org-it', name: 'Digitalisering och IT' },
  { id: 'org-drift', name: 'Drift' },
];
const teams = [
  { id: 'team-platform', name: 'Plattform' },
  { id: 'team-network', name: 'Nätverk' },
];

const users: UserSearchRow[] = [
  { full_name: 'Anna Andersson', email: 'anna.andersson@sundsvall.se', organization_id: 'org-drift', team_id: 'team-platform', roles: ['line_manager'] },
  { full_name: 'Björn Berg', email: 'bjorn.berg@sundsvall.se', organization_id: 'org-it', team_id: 'team-network', roles: ['employee'] },
  { full_name: null, email: 'cecilia.carlsson@sundsvall.se', organization_id: null, team_id: null, roles: ['portfolio_manager'] },
  { full_name: 'David Dahl', email: 'david.dahl@sundsvall.se', organization_id: 'org-it', team_id: null, roles: [] },
];

function search(query: string): Array<string | null> {
  return filterUsers(users, query, organizations, teams).map((user) => user.full_name ?? user.email);
}

describe('filterUsers', () => {
  it('returns every user for an empty or whitespace-only query', () => {
    expect(search('')).toHaveLength(4);
    expect(search('   ')).toHaveLength(4);
  });

  it('matches names and email addresses without case sensitivity', () => {
    expect(search('anna and')).toEqual(['Anna Andersson']);
    expect(search('BJORN.BERG@')).toEqual(['Björn Berg']);
    expect(search('cecilia.carlsson')).toEqual(['cecilia.carlsson@sundsvall.se']);
  });

  it('matches team and organization names', () => {
    expect(search('plattform')).toEqual(['Anna Andersson']);
    expect(search('nätverk')).toEqual(['Björn Berg']);
    expect(search('digitalisering')).toEqual(['Björn Berg', 'David Dahl']);
    expect(search('drift')).toEqual(['Anna Andersson']);
  });

  it.each([
    ['admin', ['admin']],
    ['administratör', ['admin']],
    ['godkännare', ['approver']],
    ['linjechef', ['line_manager']],
    ['projektportföljansvarig', ['portfolio_manager']],
    ['ekonomi', ['economy']],
  ])('matches the Swedish role %s', (query, roles) => {
    const [user] = filterUsers([{ ...users[0], roles }], query, organizations, teams);
    expect(user.roles).toEqual(roles);
  });

  it('uses Medarbetare when no special role is displayed', () => {
    expect(search('medarbetare')).toEqual(['Björn Berg', 'David Dahl']);
  });

  it('combines words across user, organization and role', () => {
    expect(search('anna drift linjechef')).toEqual(['Anna Andersson']);
    expect(search('anna nätverk')).toEqual([]);
  });

  it('finds consultants by category and treats everyone else as employed', () => {
    const [anna, ...others] = users;
    const names = (query: string) => filterUsers([{ ...anna, employment_type: 'consultant' }, ...others], query, organizations, teams).map((user) => user.full_name ?? user.email);
    expect(names('konsult')).toEqual(['Anna Andersson']);
    expect(names('anställd')).toEqual(['Björn Berg', 'cecilia.carlsson@sundsvall.se', 'David Dahl']);
  });

  it('finds users whose requested organization awaits confirmation', () => {
    const pending: UserSearchRow[] = [
      ...users,
      { full_name: 'Erik Ek', email: 'erik.ek@sundsvall.se', organization_id: null, requested_organization_id: 'org-drift', team_id: null, roles: ['employee'] },
    ];
    const names = (query: string) => filterUsers(pending, query, organizations, teams).map((user) => user.full_name);
    expect(names('väntar')).toEqual(['Erik Ek']);
    expect(names('drift')).toEqual(['Anna Andersson', 'Erik Ek']);
  });
});
