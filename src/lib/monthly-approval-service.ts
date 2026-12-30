import { supabase } from '@/integrations/supabase/client';
import {
  groupMonthlyApprovalRows,
  toMonthlyWeekStatus,
  type MonthlyApprovalPerson,
  type MonthlyApprovalRow,
} from './monthly-approval';

const PAGE_SIZE = 1000;

interface MonthlyApprovalRpcRow {
  user_id: string;
  full_name: string | null;
  email: string;
  organization_id: string | null;
  organization_name: string | null;
  week_start: string;
  week_end: string;
  week_status: string;
  total_hours: number | string;
}

/** Reads every page so the report never silently stops at the API's row cap. */
async function readPeople(source: 'monthly_approval_report' | 'monthly_week_statuses', month: string): Promise<MonthlyApprovalPerson[]> {
  const rows: MonthlyApprovalRow[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase.rpc(source, { _month: `${month}-01` })
      .order('user_id')
      .order('week_start')
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error('Kunde inte hämta månadsuppföljningen. Försök igen.');
    const page = (data ?? []) as unknown as MonthlyApprovalRpcRow[];
    rows.push(...page.map((row) => ({
      userId: row.user_id,
      fullName: row.full_name,
      email: row.email,
      organizationId: row.organization_id,
      organizationName: row.organization_name,
      week: {
        weekStart: row.week_start,
        weekEnd: row.week_end,
        status: toMonthlyWeekStatus(row.week_status),
        hours: Number(row.total_hours),
      },
    })));
    if (page.length < PAGE_SIZE) break;
  }
  return groupMonthlyApprovalRows(rows);
}

/** People with at least one week that is not fully approved. */
export const fetchMonthlyApprovalReport = (month: string): Promise<MonthlyApprovalPerson[]> =>
  readPeople('monthly_approval_report', month);

/** Everyone the caller may follow up, fully approved people included. */
export const fetchMonthlyWeekStatuses = (month: string): Promise<MonthlyApprovalPerson[]> =>
  readPeople('monthly_week_statuses', month);
