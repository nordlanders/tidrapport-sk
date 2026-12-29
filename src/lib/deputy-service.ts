import { supabase } from '@/integrations/supabase/client';
import type { Delegation, DelegationInput } from './deputy';

export interface Person { id: string; name: string; email: string }
export interface NamedDelegation extends Delegation { delegatorName: string; delegateName: string }
export interface DeputyAssignment { delegatorId: string; delegatorName: string; endsOn: string }

const PAGE_SIZE = 1000;
const displayName = (fullName: string | null, email: string | null): string => fullName?.trim() || email || 'Användare utan namn';

async function fetchNames(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const { data, error } = await supabase.rpc('get_users_display', { _ids: unique });
  if (error) throw error;
  return new Map((data ?? []).map((row) => [row.id, displayName(row.full_name, row.email)]));
}

/** Every assignment the signed-in user may see: their own, those where they are the deputy and, for administrators, all. */
export async function fetchDelegations(): Promise<NamedDelegation[]> {
  const rows: Delegation[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('approver_delegations')
      .select('id, delegator_id, delegate_id, starts_on, ends_on, is_active')
      .order('ends_on', { ascending: false })
      .order('id')
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []).map((row) => ({
      id: row.id, delegatorId: row.delegator_id, delegateId: row.delegate_id,
      startsOn: row.starts_on, endsOn: row.ends_on, isActive: row.is_active,
    })));
    if ((data ?? []).length < PAGE_SIZE) break;
  }
  const names = await fetchNames(rows.flatMap((row) => [row.delegatorId, row.delegateId]));
  return rows.map((row) => ({
    ...row,
    // The database withholds names once an assignment no longer gives a reason to show them.
    delegatorName: names.get(row.delegatorId) ?? 'Tidigare chef',
    delegateName: names.get(row.delegateId) ?? 'Tidigare vikarie',
  }));
}

/** The managers the user is deputy for on the given day. */
export async function fetchActiveDeputyAssignments(userId: string, today: string): Promise<DeputyAssignment[]> {
  const { data, error } = await supabase
    .from('approver_delegations')
    .select('delegator_id, ends_on')
    .eq('delegate_id', userId)
    .eq('is_active', true)
    .lte('starts_on', today)
    .gte('ends_on', today)
    .order('ends_on')
    .order('id');
  if (error) throw error;
  const names = await fetchNames((data ?? []).map((row) => row.delegator_id));
  return (data ?? []).map((row) => ({
    delegatorId: row.delegator_id,
    delegatorName: names.get(row.delegator_id) ?? 'Tidigare chef',
    endsOn: row.ends_on,
  }));
}

/** At most 20 matches; managersOnly limits the result to approvers and line managers. */
export async function searchDeputyCandidates(search: string, managersOnly: boolean): Promise<Person[]> {
  const { data, error } = await supabase.rpc('deputy_candidates', { _search: search, _managers_only: managersOnly });
  if (error) throw error;
  return (data ?? []).map((row) => ({ id: row.id, name: displayName(row.full_name, row.email), email: row.email }));
}

export async function createDelegation(input: DelegationInput): Promise<void> {
  if (!input.delegatorId || !input.delegateId) throw new Error('Chef och vikarie måste väljas.');
  const { error } = await supabase.from('approver_delegations').insert({
    delegator_id: input.delegatorId, delegate_id: input.delegateId, starts_on: input.startsOn, ends_on: input.endsOn,
  });
  if (error) throw error;
}

export async function setDelegationActive(id: string, isActive: boolean): Promise<void> {
  const { data, error } = await supabase.from('approver_delegations').update({ is_active: isActive }).eq('id', id).select('id');
  if (error) throw error;
  if ((data ?? []).length === 0) throw new Error('Vikarieuppdraget kunde inte ändras.');
}

export async function deleteDelegation(id: string): Promise<void> {
  const { data, error } = await supabase.from('approver_delegations').delete().eq('id', id).select('id');
  if (error) throw error;
  if ((data ?? []).length === 0) throw new Error('Vikarieuppdraget kunde inte tas bort.');
}
