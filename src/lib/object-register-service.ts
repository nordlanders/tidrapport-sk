import * as XLSX from 'xlsx';
import { supabase } from '@/integrations/supabase/client';
import {
  normalizeObjectInput, parseObjectImportRows, type ObjectImportPreview, type ObjectInput, type ObjectRow,
} from './object-register';

export interface ObjectCustomer { id: string; name: string }
export interface ObjectRegister { objects: ObjectRow[]; customers: ObjectCustomer[] }
export interface ObjectImportResult { rowNumber: number; status: 'created' | 'error'; message: string }

const PAGE_SIZE = 1000;
const IMPORT_BATCH_SIZE = 50;
const COLUMNS = 'id, ci_number, name, object_number, service_type, customer_id, is_active';

/** The whole register with the names it refers to. Only administrators receive rows. */
export async function fetchObjectRegister(): Promise<ObjectRegister> {
  const customerResult = await supabase.rpc('get_customers_basic');
  if (customerResult.error) throw new Error('Kunde inte läsa kunderna. Försök igen.');
  const customers: ObjectCustomer[] = customerResult.data ?? [];
  const customerNames = new Map(customers.map(customer => [customer.id, customer.name]));
  const objects: ObjectRow[] = [];
  for (;;) {
    const { data, error } = await supabase.from('configuration_items').select(COLUMNS).order('id').range(objects.length, objects.length + PAGE_SIZE - 1);
    if (error) throw new Error('Kunde inte läsa objekten. Försök igen.');
    if (!data?.length) return { objects, customers };
    objects.push(...data.map(item => ({
      id: item.id, ciNumber: item.ci_number, name: item.name,
      objectNumber: item.object_number, serviceType: item.service_type, customerId: item.customer_id,
      customerName: item.customer_id ? customerNames.get(item.customer_id) ?? '' : '', isActive: item.is_active,
    })));
  }
}

function toRecord(raw: ObjectInput) {
  const input = normalizeObjectInput(raw);
  return {
    ci_number: input.ciNumber || null, name: input.name, object_number: input.objectNumber || null, service_type: input.serviceType || null, customer_id: input.customerId || null,
  };
}

const saveError = (code: string | undefined, fallback: string): string =>
  code === '23505' ? 'CI-numret finns redan i registret.' : code === '42501' ? 'Du har inte behörighet att ändra objekt.' : fallback;

/** Creates an object, or updates the one with the given id. */
export async function saveObject(id: string | null, input: ObjectInput): Promise<void> {
  const record = toRecord(input);
  const { data, error } = id
    ? await supabase.from('configuration_items').update(record).eq('id', id).select('id')
    : await supabase.from('configuration_items').insert(record).select('id');
  if (error) throw new Error(saveError(error.code, 'Kunde inte spara objektet. Försök igen.'));
  if (!data?.length) throw new Error('Objektet sparades inte. Ladda om sidan och försök igen.');
}

export async function setObjectActive(id: string, isActive: boolean): Promise<void> {
  const { data, error } = await supabase.from('configuration_items').update({ is_active: isActive }).eq('id', id).select('id');
  if (error || !data?.length) throw new Error('Kunde inte ändra objektets status. Försök igen.');
}

/** Imports the rows in batches; a batch that fails is retried row by row so that every row gets its own result. */
export async function importObjects(rows: ObjectImportPreview[], onProgress: (done: number) => void): Promise<ObjectImportResult[]> {
  const results: ObjectImportResult[] = [];
  for (let start = 0; start < rows.length; start += IMPORT_BATCH_SIZE) {
    const batch = rows.slice(start, start + IMPORT_BATCH_SIZE);
    const { error } = await supabase.from('configuration_items').insert(batch.map(toRecord));
    if (!error) results.push(...batch.map(row => ({ rowNumber: row.rowNumber, status: 'created' as const, message: 'Importerad' })));
    else {
      for (const row of batch) {
        const single = await supabase.from('configuration_items').insert(toRecord(row));
        results.push(single.error
          ? { rowNumber: row.rowNumber, status: 'error', message: saveError(single.error.code, 'Kunde inte importera raden.') }
          : { rowNumber: row.rowNumber, status: 'created', message: 'Importerad' });
      }
    }
    onProgress(results.length);
  }
  return results;
}

/** Reads an Excel or CSV file; CSV files saved by Excel in Windows encoding are decoded as such. */
export async function readObjectImportFile(
  file: File, existing: ObjectRow[],
): Promise<ObjectImportPreview[]> {
  if (!/\.(xlsx|csv)$/i.test(file.name)) throw new Error('Välj en Excel-fil (.xlsx) eller CSV-fil (.csv).');
  if (file.size > 2 * 1024 * 1024) throw new Error('Filen får vara högst 2 MB.');
  const buffer = await file.arrayBuffer();
  let workbook: XLSX.WorkBook;
  if (/\.csv$/i.test(file.name)) {
    const utf8 = new TextDecoder('utf-8').decode(buffer);
    const text = utf8.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(buffer) : utf8;
    workbook = XLSX.read(text.replace(/^\uFEFF/, ''), { type: 'string', raw: true });
  } else workbook = XLSX.read(buffer, { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error('Filen saknar ett kalkylblad.');
  return parseObjectImportRows(XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: false, blankrows: true }), existing);
}

export function downloadObjectImportTemplate(): void {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([['CI nummer', 'Systemnamn', 'Objektnummer']]);
  XLSX.utils.book_append_sheet(workbook, sheet, 'Objekt');
  XLSX.writeFile(workbook, 'objektmall.xlsx');
}
