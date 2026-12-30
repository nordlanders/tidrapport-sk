import { supabase } from '@/integrations/supabase/client';

export interface ProjectConfigurationItem {
  id: string;
  ciNumber: string | null;
  name: string;
  objectNumber: string | null;
  isActive: boolean;
  serviceType?: string | null;
  activityTypeId?: string | null;
  activityTypeHidden?: boolean;
}

/** Readable label for the limited project-picker view of the object register. */
export const configurationItemLabel = (
  item: Pick<ProjectConfigurationItem, 'ciNumber' | 'name' | 'objectNumber'>,
): string => [
  item.ciNumber ? `CI-nummer ${item.ciNumber}` : null,
  item.objectNumber ? `Objektnummer ${item.objectNumber}` : null,
  item.name,
].filter((part): part is string => Boolean(part)).join(' · ');

/** Reads only the register fields needed by project maintainers, in stable pages. */
export async function fetchProjectConfigurationItems(): Promise<ProjectConfigurationItem[]> {
  const items: ProjectConfigurationItem[] = [];
  while (true) {
    const { data, error } = await supabase
      .rpc('project_configuration_items_with_mapping')
      .order('id')
      .range(items.length, items.length + 499);
    if (error) throw error;
    if (!data?.length) break;
    items.push(...data.map((item) => ({
      id: item.id,
      ciNumber: item.ci_number ?? null,
      name: item.name,
      objectNumber: item.object_number ?? null,
      isActive: item.is_active,
      serviceType: item.service_type,
      activityTypeId: item.activity_type_id,
      activityTypeHidden: item.activity_type_hidden,
    })));
  }
  return items;
}
