import { supabase } from '@/integrations/supabase/client';
import type { OrganizationNode } from './organization-hierarchy';

const PAGE_SIZE = 1000;

/** Every organization with its place in the hierarchy. */
export async function fetchOrganizations(): Promise<OrganizationNode[]> {
  const rows: OrganizationNode[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('organizations')
      .select('id, name, parent_id')
      .order('name')
      .order('id')
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []).map((row) => ({ id: row.id, name: row.name, parentId: row.parent_id })));
    if ((data ?? []).length < PAGE_SIZE) break;
  }
  return rows;
}

export async function saveOrganization(input: { id: string | null; name: string; parentId: string | null }): Promise<void> {
  const values = { name: input.name, parent_id: input.parentId };
  const { error } = input.id
    ? await supabase.from('organizations').update(values).eq('id', input.id)
    : await supabase.from('organizations').insert(values);
  if (error) throw error;
}

export async function deleteOrganization(id: string): Promise<void> {
  const { error } = await supabase.from('organizations').delete().eq('id', id);
  if (error) throw error;
}

/** Sets the signed-in user's organization. The database allows it once, for accounts created through single sign-on. */
export async function chooseOwnOrganization(userId: string, organizationId: string): Promise<void> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ organization_id: organizationId })
    .eq('id', userId)
    .is('organization_id', null)
    .select('id');
  if (error) throw error;
  if ((data ?? []).length === 0) throw new Error('Din organisation är redan vald. Kontakta en administratör om den behöver ändras.');
}
