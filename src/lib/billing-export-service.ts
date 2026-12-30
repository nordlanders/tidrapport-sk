import * as XLSX from 'xlsx';
import { supabase } from '@/integrations/supabase/client';
import { approvalSheets, billingSheet, billingTotals, buildBillingRows, summarySheet, type WorkbookSheet } from './billing-export';
import { fetchMonthlyWeekStatuses } from './monthly-approval-service';
import { fetchBillingBasis } from './time-entries-service';

const LIST_COLUMNS = 'id, period_year, period_month, filename, row_count, total_hours, created_at, created_by';
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface BillingExport {
  id: string;
  period_year: number;
  period_month: number;
  filename: string;
  row_count: number;
  total_hours: number;
  created_at: string;
  created_by: string | null;
}

/** Week counts and week statuses are whole numbers and text; every other number shows two decimals. */
const isCount = (header: string | number) => /^(Antal |Godkända veckor)/.test(String(header));

export function workbookToBase64(sheets: readonly WorkbookSheet[]): string {
  const book = XLSX.utils.book_new();
  for (const { name, rows, totalRows = 0 } of sheets) {
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    const [header] = rows;
    sheet['!cols'] = header.map((_, column) => ({
      wch: Math.min(45, Math.max(...rows.map((row) => String(row[column] ?? '').length)) + 3),
    }));
    sheet['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1 - totalRows, c: header.length - 1 } }) };
    rows.forEach((row, r) => row.forEach((value, c) => {
      if (typeof value === 'number' && !isCount(header[c])) sheet[XLSX.utils.encode_cell({ r, c })].z = '#,##0.00';
    }));
    XLSX.utils.book_append_sheet(book, sheet, name);
  }
  return XLSX.write(book, { type: 'base64', bookType: 'xlsx', compression: true }) as string;
}

function download(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const xlsxBlob = (base64: string) =>
  new Blob([Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))], { type: XLSX_TYPE });

export async function fetchBillingExports(): Promise<BillingExport[]> {
  const { data, error } = await supabase.from('billing_exports').select(LIST_COLUMNS)
    .order('period_year', { ascending: false })
    .order('period_month', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

/** Builds, saves and downloads the month's workbook. Returns null when nobody has reported any time. */
export async function createBillingExport(period: { year: number; month: number; from: string; to: string }, stamp: string, userId: string) {
  const month = period.from.slice(0, 7);
  const [basis, people] = await Promise.all([fetchBillingBasis(period.from, period.to), fetchMonthlyWeekStatuses(month)]);
  if (basis.entries.length === 0 && basis.absences.length === 0) return null;
  const rows = buildBillingRows(basis.entries, basis.timeTypes, basis.projects, basis.activityNames);
  const totals = billingTotals(rows);
  const content = workbookToBase64([
    billingSheet(rows),
    summarySheet(basis.entries, basis.absences, rows, basis.projects),
    ...approvalSheets(people),
  ]);
  const filename = `debitering_${month}_${stamp}.xlsx`;
  const { data, error } = await supabase.from('billing_exports').insert({
    period_year: period.year,
    period_month: period.month,
    filename,
    xlsx_base64: content,
    row_count: rows.length,
    total_hours: Number(totals.totalHours.toFixed(2)),
    created_by: userId,
  }).select(LIST_COLUMNS).single();
  if (error) throw new Error(error.message);
  download(filename, xlsxBlob(content));
  return { saved: data as BillingExport, rowCount: rows.length, ...totals };
}

/** Downloads a saved file unchanged; files from before the workbook are CSV. */
export async function downloadBillingExport(id: string, filename: string): Promise<void> {
  const { data, error } = await supabase.from('billing_exports').select('csv_content, xlsx_base64').eq('id', id).single();
  if (error) throw new Error(error.message);
  download(filename, data.xlsx_base64
    ? xlsxBlob(data.xlsx_base64)
    // The byte order mark makes Excel read the file as UTF-8.
    : new Blob(['\uFEFF' + data.csv_content], { type: 'text/csv;charset=utf-8;' }));
}

export async function deleteBillingExport(id: string): Promise<void> {
  const { error } = await supabase.from('billing_exports').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
