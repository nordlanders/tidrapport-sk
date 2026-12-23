import { supabase } from '@/integrations/supabase/client';

const PAGE_SIZE = 1000;

export interface Team {
  id: string;
  name: string;
  organizationId: string | null;
}

/** All teams, in a stable name order. Only administrators can read the register. */
export async function fetchTeams(): Promise<Team[]> {
  const teams: Team[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('teams')
      .select('id, name, organization_id')
      .order('name')
      .order('id')
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    teams.push(...(data ?? []).map((team) => ({ id: team.id, name: team.name, organizationId: team.organization_id })));
    if ((data ?? []).length < PAGE_SIZE) break;
  }
  return teams;
}

/** Counts members without exposing any additional profile fields to the team register. */
export async function fetchTeamMemberCounts(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, team_id')
      .not('team_id', 'is', null)
      .order('team_id')
      .order('id')
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    for (const row of data ?? []) {
      if (row.team_id) counts[row.team_id] = (counts[row.team_id] ?? 0) + 1;
    }
    if ((data ?? []).length < PAGE_SIZE) break;
  }
  return counts;
}

export async function saveTeam(input: { id: string | null; name: string; organizationId: string }): Promise<void> {
  const values = { name: input.name.trim(), organization_id: input.organizationId };
  const { error } = input.id
    ? await supabase.from('teams').update(values).eq('id', input.id)
    : await supabase.from('teams').insert(values);
  if (error) throw error;
}

export async function deleteTeam(id: string): Promise<void> {
  const { error } = await supabase.from('teams').delete().eq('id', id);
  if (error) throw error;
}

export async function setUserTeam(userId: string, teamId: string | null): Promise<void> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ team_id: teamId })
    .eq('id', userId)
    .select('id');
  if (error) throw error;
  if ((data ?? []).length !== 1) throw new Error('Användaren kunde inte uppdateras. Ladda om sidan och försök igen.');
}
