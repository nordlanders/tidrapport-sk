import { supabase } from '@/integrations/supabase/client';

export type ServiceTypeMapping = { id: string; name: string; activity_type_id: string | null };

export async function fetchServiceTypeMappings(): Promise<ServiceTypeMapping[]> {
  const { data, error } = await supabase.from('service_type_activity_mappings').select('id, name, activity_type_id').order('name');
  if (error) throw error;
  return data ?? [];
}

export async function saveServiceTypeMapping(input: { id: string; activityTypeId: string | null }): Promise<void> {
  const { data, error } = await supabase.from('service_type_activity_mappings').update({ activity_type_id: input.activityTypeId }).eq('id', input.id).select('id');
  if (error) throw error;
  if (data?.length !== 1) throw new Error('Kopplingen kunde inte sparas. Du kan sakna behörighet.');
}

/** Hidden mappings cannot be selected by non-administrators, including through object selection. */
export function mappedActivityType(item: { activityTypeId?: string | null; activityTypeHidden?: boolean } | undefined, isAdmin: boolean): string | null {
  return item?.activityTypeId && (isAdmin || !item.activityTypeHidden) ? item.activityTypeId : null;
}
