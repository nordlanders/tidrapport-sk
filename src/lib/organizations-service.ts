import { supabase } from '@/integrations/supabase/client';
import type { OrganizationNode } from './organization-hierarchy';
import type { OrganizationManager } from './organization-manager';

const PAGE_SIZE = 1000;

export interface OrganizationRecord extends OrganizationNode {
  managerId: string | null;
}

/** Every organization with its place in the hierarchy and its responsible manager. */
export async function fetchOrganizations(): Promise<OrganizationRecord[]> {
  const rows: OrganizationRecord[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('organizations')
      .select('id, name, parent_id, manager_id')
      .order('name')
      .order('id')
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []).map((row) => ({ id: row.id, name: row.name, parentId: row.parent_id, managerId: row.manager_id })));
    if ((data ?? []).length < PAGE_SIZE) break;
  }
  return rows;
}

/** All current line managers, for the administrator's organization form. */
export async function fetchOrganizationManagers(): Promise<OrganizationManager[]> {
  const managers: OrganizationManager[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase.rpc('organization_manager_candidates').range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    managers.push(...(data ?? []));
    if ((data ?? []).length < PAGE_SIZE) break;
  }
  return managers;
}

export async function saveOrganization(input: { id: string | null; name: string; parentId: string | null; managerId: string | null }): Promise<void> {
  const values = { name: input.name, parent_id: input.parentId, manager_id: input.managerId };
  const { error } = input.id
    ? await supabase.from('organizations').update(values).eq('id', input.id)
    : await supabase.from('organizations').insert(values);
  if (error) throw error;
}

export async function deleteOrganization(id: string): Promise<void> {
  const { count, error: countError } = await supabase
    .from('teams')
    .select('id', { count: 'exact', head: true })
    .eq('organization_id', id);
  if (countError) throw countError;
  if ((count ?? 0) > 0) throw new Error('Organisationen har kopplade team. Flytta eller ta bort teamen först.');

  const { error } = await supabase.from('organizations').delete().eq('id', id);
  if (error) {
    if (error.code === '23503') throw new Error('Organisationen används av andra poster och kan inte tas bort.');
    throw error;
  }
}

/**
 * Records which organization the signed-in user says they belong to. It grants no access:
 * an administrator confirms it. The database accepts it once, for accounts created through single sign-on.
 */
export async function requestOwnOrganization(userId: string, organizationId: string): Promise<void> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ requested_organization_id: organizationId })
    .eq('id', userId)
    .is('organization_id', null)
    .is('requested_organization_id', null)
    .select('id');
  if (error) throw error;
  if ((data ?? []).length === 0) throw new Error('Ditt val är redan registrerat. Kontakta en administratör om det behöver ändras.');
}
