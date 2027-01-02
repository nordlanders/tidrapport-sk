import { supabase } from '@/integrations/supabase/client';

export type ActivityType = { id: string; code: string; name: string; is_hidden?: boolean; include_in_portfolio?: boolean };
export type ActivityTypeInput = { id: string | null; code: string; name: string; is_hidden?: boolean; include_in_portfolio?: boolean };

export function selectableActivityTypes(items: ActivityType[], isAdmin: boolean): ActivityType[] {
  return items.filter((item) => isAdmin || !item.is_hidden);
}

export function validateActivityType(code: string, name: string): string | null {
  if (!/^[0-9]{4}$/.test(code.trim())) return 'Numret måste bestå av exakt fyra siffror.';
  if (!name.trim()) return 'Ange en beskrivning för aktivitetstypen.';
  return null;
}

export const activityTypeLabel = (item: ActivityType): string => `${item.code} – ${item.name}`;

export function validateProjectActivityType(id: string | null | undefined): string | null {
  return !id?.trim() || id === 'none' ? 'Välj en aktivitetstyp för projektet.' : null;
}

export async function fetchActivityTypes(): Promise<ActivityType[]> {
  const items: ActivityType[] = [];
  while (true) {
    const { data, error } = await supabase.from('activity_types').select('id, code, name, is_hidden, include_in_portfolio')
      .order('code').order('id').range(items.length, items.length + 499);
    if (error) throw error;
    if (!data?.length) return items;
    items.push(...data);
  }
}

export async function saveActivityType(input: ActivityTypeInput): Promise<void> {
  const validation = validateActivityType(input.code, input.name);
  if (validation) throw new Error(validation);
  const values = { code: input.code.trim(), name: input.name.trim(), is_hidden: input.is_hidden ?? false, include_in_portfolio: input.include_in_portfolio ?? true };
  const result = input.id
    ? await supabase.from('activity_types').update(values).eq('id', input.id).select('id')
    : await supabase.from('activity_types').insert(values).select('id');
  if (result.error) {
    if (result.error.code === '23505') throw new Error('Numret används redan av en annan aktivitetstyp.');
    throw result.error;
  }
  if (result.data?.length !== 1) throw new Error('Aktivitetstypen kunde inte sparas. Du kan sakna behörighet.');
}

export async function deleteActivityType(id: string): Promise<void> {
  const { data, error } = await supabase.from('activity_types').delete().eq('id', id).select('id');
  if (error) {
    if (error.code === '23503') throw new Error('Aktivitetstypen används på projekt och kan inte tas bort. Byt eller ta bort projektens aktivitetstyp först.');
    throw error;
  }
  if (data?.length !== 1) throw new Error('Aktivitetstypen kunde inte tas bort. Den kan redan vara borttagen eller så saknar du behörighet.');
}