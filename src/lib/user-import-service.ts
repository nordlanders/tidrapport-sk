import { supabase } from '@/integrations/supabase/client';
import * as XLSX from 'xlsx';
import type { ImportOrganization } from './user-import';
import type { ImportResult, ImportUser } from './user-import';
export async function fetchImportOrganizations(): Promise<ImportOrganization[]> {
  const result: ImportOrganization[] = [];
  for (;;) {
    const { data, error } = await supabase.from('organizations').select('id, name').order('id').range(result.length, result.length + 99);
    if (error) throw new Error('Kunde inte läsa organisationerna. Försök igen.');
    if (!data?.length) return result;
    result.push(...data);
  }
}
export async function submitUserImport(rows: ImportUser[], dryRun: boolean): Promise<ImportResult[]> {
  const { data, error } = await supabase.functions.invoke<{ results: ImportResult[]; error?: string }>('admin-import-users', { body: { rows, dryRun } });
  if (error || data?.error || !data?.results || data.results.length !== rows.length) throw new Error(data?.error ?? 'Kunde inte slutföra anropet. Kontrollera användarlistan innan du försöker igen.');
  return data.results;
}
export function downloadImportResults(rows: ImportUser[], results: ImportResult[]): void {
  const workbook = XLSX.utils.book_new();
  const grid = [['Rad', 'Namn', 'E-post', 'Status', 'Meddelande', 'Startlösenord'], ...results.map(result => [String(result.rowNumber), rows.find(row => row.rowNumber === result.rowNumber)?.fullName ?? '', result.email, result.status === 'created' ? 'Skapad' : result.status === 'skipped' ? 'Överhoppad' : 'Fel', result.message, result.password ?? ''])];
  // Explicit strings prevent imported names/emails from becoming spreadsheet formulas.
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(grid), 'Importresultat');
  XLSX.writeFile(workbook, 'anvandarimport-resultat.xlsx');
}
