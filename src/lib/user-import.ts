import * as XLSX from 'xlsx';
import { importRoles, normalizeImportText, validateImportUser, type ImportUser } from '../../supabase/functions/_shared/user-import';
export type { ImportUser, ImportResult } from '../../supabase/functions/_shared/user-import';
export interface ImportPreview extends ImportUser { organizationName: string; roleName: string; issue: string; }
export interface ImportOrganization { id: string; name: string; }
const requiredHeaders = ['namn', 'e-post', 'organisation'];
export function parseImportRows(grid: unknown[][], organizations: ImportOrganization[]): ImportPreview[] {
  const headers = (grid[0] ?? []).map(value => normalizeImportText(String(value ?? '')));
  if (requiredHeaders.some(header => !headers.includes(header))) throw new Error('Filen måste ha kolumnerna Namn, E-post och Organisation.');
  if (new Set(headers).size !== headers.length) throw new Error('Kolumnrubrikerna får inte vara dubblerade.');
  const rows = grid.slice(1).map((cells, index) => ({ cells, rowNumber: index + 2 }))
    .filter(({ cells }) => cells.some(cell => String(cell ?? '').trim() !== ''));
  if (rows.length === 0) throw new Error('Filen innehåller inga användare.');
  if (rows.length > 100) throw new Error('Importera högst 100 användare per fil.');
  const emails = rows.map(({ cells }) => normalizeImportText(String(cells[headers.indexOf('e-post')] ?? '')));
  return rows.map(({ cells, rowNumber }, index) => {
    const cell = (name: string): string => String(cells[headers.indexOf(name)] ?? '').trim();
    const organizationName = cell('organisation');
    const matches = organizations.filter(org => normalizeImportText(org.name) === normalizeImportText(organizationName) || org.id === organizationName);
    const roleName = cell('roll') || 'Medarbetare';
    const roleKey = Object.keys(importRoles).find(key => normalizeImportText(key) === normalizeImportText(roleName)) as keyof typeof importRoles | undefined;
    const row: ImportUser = { rowNumber, fullName: cell('namn'), email: emails[index], organizationId: matches.length === 1 ? matches[0].id : '', role: roleKey ? importRoles[roleKey] : 'employee' };
    const issue = !roleKey ? 'Okänd roll. Välj Medarbetare, Linjechef eller Godkännare.'
      : matches.length > 1 ? 'Organisationens namn är inte unikt. Ange dess ID.'
      : validateImportUser(row) ?? (emails.filter(email => email === row.email).length > 1 ? 'E-postadressen förekommer flera gånger i filen.' : '');
    return { ...row, organizationName, roleName, issue };
  });
}
export async function readImportFile(file: File, organizations: ImportOrganization[]): Promise<ImportPreview[]> {
  if (!/\.(xlsx|csv)$/i.test(file.name)) throw new Error('Välj en Excel-fil (.xlsx) eller CSV-fil (.csv).');
  if (file.size > 2 * 1024 * 1024) throw new Error('Filen får vara högst 2 MB.');
  const workbook = /\.csv$/i.test(file.name)
    ? XLSX.read(await file.text(), { type: 'string', raw: true })
    : XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error('Filen saknar ett kalkylblad.');
  return parseImportRows(XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: false, blankrows: true }), organizations);
}
export function downloadImportTemplate(): void {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['Namn', 'E-post', 'Organisation', 'Roll']]), 'Användare');
  XLSX.writeFile(workbook, 'anvandarmall.xlsx');
}
