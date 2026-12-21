import { supabase } from '@/integrations/supabase/client';

// A full working day is eight hours, as in the report charts.
export const HOURS_PER_ABSENCE_DAY = 8;

export const absenceHoursToDays = (hours: number): number => hours / HOURS_PER_ABSENCE_DAY;

export interface AbsenceSummaryRow {
  reasonId: string | null;
  name: string;
  hours: number;
  approvedHours: number;
  days: number;
}

export function buildAbsenceSummary(rows: { absence_reason_id: string | null; reason_name: string; total_hours: number; approved_hours: number }[]): { rows: AbsenceSummaryRow[]; totalHours: number; totalDays: number } {
  const summary = rows.map((row) => ({
    reasonId: row.absence_reason_id,
    name: row.reason_name,
    hours: Number(row.total_hours),
    approvedHours: Number(row.approved_hours),
    days: absenceHoursToDays(Number(row.total_hours)),
  })).sort((a, b) => b.hours - a.hours || a.name.localeCompare(b.name, 'sv'));
  const totalHours = summary.reduce((sum, row) => sum + row.hours, 0);
  return { rows: summary, totalHours, totalDays: absenceHoursToDays(totalHours) };
}

export async function fetchAbsenceSummary(userId: string, year: number) {
  const { data, error } = await supabase.rpc('absence_summary', { _user_id: userId, _from: `${year}-01-01`, _to: `${year}-12-31` });
  if (error) throw error;
  return buildAbsenceSummary(data ?? []);
}
