import { supabase } from '@/integrations/supabase/client';
import type { Employee } from './employees';

const PAGE_SIZE = 1000;

/** The people the signed-in manager is responsible for. The database function decides who that is. */
export async function fetchMyEmployees(): Promise<Employee[]> {
  const employees: Employee[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase.rpc('my_employees_with_teams').range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    employees.push(...(data ?? []).map((row) => ({
      id: row.id,
      name: row.full_name?.trim() || row.email,
      email: row.email,
      organizationName: row.organization_name,
      teamName: row.team_name,
      lastSignInAt: row.last_sign_in_at,
      lastTimeRegisteredAt: row.last_time_registered_at,
    })));
    if ((data ?? []).length < PAGE_SIZE) break;
  }
  return employees;
}
