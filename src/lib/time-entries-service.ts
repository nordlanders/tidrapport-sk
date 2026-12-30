import { supabase } from '@/integrations/supabase/client';
import { chunk } from '@/lib/bulk-approval';

const PAGE_SIZE = 500;
const BEFORE_FIRST_ID = '00000000-0000-0000-0000-000000000000';

/**
 * Reads every matching row. The API caps each response without saying so, so reading continues after the
 * last received id until a page is empty. Any failed page fails the whole read: totals are never partial.
 */
export async function readAllById<T extends { id: string }>(
  readPage: (afterId: string, limit: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  let afterId = BEFORE_FIRST_ID;
  while (true) {
    const { data, error } = await readPage(afterId, PAGE_SIZE);
    if (error) throw new Error(error.message);
    if (!data?.length) return rows;
    rows.push(...data);
    afterId = data[data.length - 1].id;
  }
}

const byDate = (a: { entry_date: string; id: string }, b: { entry_date: string; id: string }) =>
  a.entry_date.localeCompare(b.entry_date) || a.id.localeCompare(b.id);

/** All entries the signed-in user may review; read access as project manager must not offer approval. */
export async function fetchReviewableEntries(status: 'submitted' | 'approved') {
  const rows = await readAllById((afterId, limit) => supabase
    .rpc('reviewable_time_entries', { _status: status })
    .select(`
      id, entry_date, hours, description, status, user_id,
      project_id, activity_id, absence_reason_id, is_absence,
      project:projects(name, customer:customers(name)),
      activity:activities(name),
      absence_reason:absence_reasons(name)
    `)
    .gt('id', afterId).order('id').limit(limit));
  return rows.sort(byDate);
}

/** All entries in the period for either one person or one project. */
export async function fetchReportEntries(from: string, to: string, scope: { userId: string } | { projectId: string }) {
  const [column, value] = 'userId' in scope ? ['user_id', scope.userId] as const : ['project_id', scope.projectId] as const;
  const rows = await readAllById((afterId, limit) => supabase.from('time_entries')
    .select('id, entry_date, hours, status, description, user_id, project_id, activity_id, is_absence, absence_reason:absence_reasons(id, name), activity:activities(id, name), project:projects(name, customer:customers(id, name))')
    .gte('entry_date', from).lte('entry_date', to)
    .eq(column, value)
    .gt('id', afterId).order('id').limit(limit));
  return rows.sort(byDate);
}

/** All project time in the period with status, rate and amount, as the basis for a billing file. */
async function fetchPricedWorkEntries(from: string, to: string) {
  return readAllById((afterId, limit) => supabase.from('priced_time_entries')
    .select('id, status, project_id, activity_id, hours, time_type, time_type_id, employment_type, factor, hourly_rate, amount')
    .gte('entry_date', from).lte('entry_date', to)
    .gt('id', afterId).order('id').limit(limit));
}

async function fetchAbsenceEntries(from: string, to: string) {
  return readAllById((afterId, limit) => supabase.from('time_entries')
    .select('id, status, hours')
    .eq('is_absence', true)
    .gte('entry_date', from).lte('entry_date', to)
    .gt('id', afterId).order('id').limit(limit));
}

/**
 * Deletes entries and returns the ids that were really removed. The database skips rows the user may not
 * delete without reporting an error, so callers must compare the result with what they asked for.
 */
export async function deleteTimeEntries(ids: readonly string[]): Promise<Set<string>> {
  const deleted = new Set<string>();
  for (const batch of chunk([...ids], 100)) {
    const { data, error } = await supabase.from('time_entries').delete().in('id', batch).select('id');
    if (error) throw new Error(error.message);
    (data ?? []).forEach((row) => deleted.add(row.id));
  }
  return deleted;
}

/** Everything a billing file for the period is built from. */
export async function fetchBillingBasis(from: string, to: string) {
  const [entries, absences, timeTypes] = await Promise.all([
    fetchPricedWorkEntries(from, to),
    fetchAbsenceEntries(from, to),
    supabase.from('time_types').select('id, code, billable'),
  ]);
  if (timeTypes.error) throw new Error(timeTypes.error.message);
  const unique = (ids: (string | null)[]) => chunk([...new Set(ids.filter((id): id is string => !!id))], 100);
  const [projects, activities] = await Promise.all([
    Promise.all(unique(entries.map((entry) => entry.project_id)).map(async (ids) => {
      const { data, error } = await supabase.from('projects')
        .select('id, name, is_capex, economic_project_number, opex_project_number, pob_number, object_number, budget_hours, created_at, ended_on, customer:customers(name), activity_type:activity_types(code, name), item:configuration_items(ci_number), managers:project_managers(profile:profiles(full_name, email))')
        .in('id', ids);
      if (error) throw new Error(error.message);
      return data;
    })),
    Promise.all(unique(entries.map((entry) => entry.activity_id)).map(async (ids) => {
      const { data, error } = await supabase.from('activities').select('id, name').in('id', ids);
      if (error) throw new Error(error.message);
      return data;
    })),
  ]);
  return {
    entries,
    absences,
    timeTypes: timeTypes.data,
    projects: projects.flat(),
    activityNames: new Map(activities.flat().map((activity) => [activity.id, activity.name])),
  };
}
