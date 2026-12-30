import { employmentTypeLabel } from './hourly-rates';

export interface BillingEntry {
  project_id: string | null;
  activity_id: string | null;
  hours: number;
  time_type: string;
  time_type_id: string | null;
  employment_type: string | null;
  factor: number;
  /** Null when no hourly rate applied on the day. */
  hourly_rate: number | null;
  amount: number | null;
}
export interface BillingTimeType { id: string; code: string; billable: boolean }
export interface BillingProject {
  id: string;
  name: string;
  is_capex: boolean;
  economic_project_number: string | null;
  opex_project_number: string | null;
  pob_number: string | null;
  object_number: string | null;
  customer: { name: string } | null;
}
/** Older entries without a time type id are "Okänd" when their code has both billable and non-billable variants. */
export type Billable = 'Ja' | 'Nej' | 'Okänd';
export interface BillingRow {
  project: BillingProject; activityName: string; timeType: string; billable: Billable; hours: number;
  category: string; factor: number; hourlyRate: number | null; amount: number | null;
}

function resolveTimeType(entry: BillingEntry, timeTypes: readonly BillingTimeType[]): { code: string; billable: Billable } {
  const exact = timeTypes.find((type) => type.id === entry.time_type_id);
  if (exact) return { code: exact.code, billable: exact.billable ? 'Ja' : 'Nej' };
  const variants = timeTypes.filter((type) => type.code === entry.time_type);
  if (variants.length === 0 || new Set(variants.map((type) => type.billable)).size > 1) return { code: entry.time_type, billable: 'Okänd' };
  return { code: entry.time_type, billable: variants[0].billable ? 'Ja' : 'Nej' };
}

/** Every project hour is kept. A missing project is an error rather than silently missing hours. */
export function buildBillingRows(
  entries: readonly BillingEntry[],
  timeTypes: readonly BillingTimeType[],
  projects: readonly BillingProject[],
  activityNames: ReadonlyMap<string, string>,
): BillingRow[] {
  const projectById = new Map(projects.map((project) => [project.id, project]));
  const rows = new Map<string, BillingRow>();
  for (const entry of entries) {
    if (!entry.project_id) continue;
    const project = projectById.get(entry.project_id);
    if (!project) throw new Error('Ett projekt med godkänd tid kunde inte hämtas. Försök igen.');
    const { code, billable } = resolveTimeType(entry, timeTypes);
    const key = [entry.project_id, entry.activity_id ?? '', code, billable, entry.employment_type, entry.factor, entry.hourly_rate].join('|');
    const row = rows.get(key) ?? {
      project, activityName: entry.activity_id ? activityNames.get(entry.activity_id) ?? '' : '', timeType: code, billable, hours: 0,
      category: employmentTypeLabel(entry.employment_type), factor: Number(entry.factor), hourlyRate: entry.hourly_rate, amount: entry.amount === null ? null : 0,
    };
    row.hours += Number(entry.hours);
    if (row.amount !== null) row.amount += Number(entry.amount);
    rows.set(key, row);
  }
  const number = (row: BillingRow) => row.project.economic_project_number?.trim() ?? '';
  return [...rows.values()].sort((a, b) =>
    Number(!number(a)) - Number(!number(b))
    || number(a).localeCompare(number(b))
    || a.project.name.localeCompare(b.project.name, 'sv')
    || a.project.id.localeCompare(b.project.id)
    || a.activityName.localeCompare(b.activityName, 'sv')
    || a.timeType.localeCompare(b.timeType, 'sv')
    || a.billable.localeCompare(b.billable, 'sv')
    || a.category.localeCompare(b.category, 'sv')
    || (a.hourlyRate ?? 0) - (b.hourlyRate ?? 0));
}

export const formatBillingHours = (hours: number): string => hours.toFixed(2).replace('.', ',');

function csvEscape(value: string): string {
  return /[",;\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

const HEADER = ['Ekonomiskt projektnummer', 'Projekt', 'Kund', 'CAPEX', 'Aktivitet', 'Tidstyp', 'Timmar', 'Debiterbar', 'OPEX-nummer', 'POB-nummer', 'Objektnummer', 'Kategori', 'Faktor', 'Timpris (kr)', 'Belopp (kr)'];

export function buildBillingCsv(rows: readonly BillingRow[]): { csv: string; totalHours: number; billableHours: number; totalAmount: number; unpricedHours: number } {
  const sum = (items: readonly BillingRow[]) => items.reduce((total, row) => total + row.hours, 0);
  const totalHours = sum(rows);
  const billableRows = rows.filter((row) => row.billable === 'Ja');
  const billableHours = sum(billableRows);
  const sumAmount = (items: readonly BillingRow[]) => items.reduce((total, row) => total + (row.amount ?? 0), 0);
  const totalAmount = sumAmount(rows);
  const unpricedHours = sum(rows.filter((row) => row.amount === null));
  const money = (value: number | null) => (value === null ? '' : formatBillingHours(value));
  const summary = (label: string, hours: number, amount: number, billable = '') => ['', '', '', '', '', label, formatBillingHours(hours), billable, '', '', '', '', '', '', money(amount)];
  const lines = [
    HEADER,
    ...rows.map(({ project, ...row }) => [
      project.economic_project_number ?? '', project.name, project.customer?.name ?? '', project.is_capex ? 'Ja' : 'Nej',
      row.activityName, row.timeType, formatBillingHours(row.hours), row.billable,
      project.opex_project_number ?? '', project.pob_number ?? '', project.object_number ?? '',
      row.category, formatBillingHours(row.factor), money(row.hourlyRate), money(row.amount),
    ]),
    summary('Totalt', totalHours, totalAmount),
    summary('Varav debiterbart', billableHours, sumAmount(billableRows), 'Ja'),
  ];
  return { csv: `${lines.map((line) => line.map(csvEscape).join(';')).join('\r\n')}\r\n`, totalHours, billableHours, totalAmount, unpricedHours };
}
