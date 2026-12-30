import { employmentTypeLabel } from './hourly-rates';
import { monthlyWeekCounts, weekLabel, WEEK_STATUS_LABELS, type MonthlyApprovalPerson } from './monthly-approval';

export type BillingStatus = 'draft' | 'submitted' | 'approved' | 'returned';

export interface BillingEntry {
  status: BillingStatus;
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
  budget_hours: number | null;
  created_at: string;
  ended_on: string | null;
  customer: { name: string } | null;
  activity_type: { code: string; name: string } | null;
  item: { ci_number: string | null } | null;
  managers: { profile: { full_name: string | null; email: string } | null }[];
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

/** Every approved project hour is kept. A missing project is an error rather than silently missing hours. */
export function buildBillingRows(
  entries: readonly BillingEntry[],
  timeTypes: readonly BillingTimeType[],
  projects: readonly BillingProject[],
  activityNames: ReadonlyMap<string, string>,
): BillingRow[] {
  const projectById = new Map(projects.map((project) => [project.id, project]));
  const rows = new Map<string, BillingRow>();
  for (const entry of entries) {
    if (!entry.project_id || entry.status !== 'approved') continue;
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

export interface WorkbookSheet {
  name: string;
  rows: (string | number)[][];
  /** Rows at the end that filters and sorting must leave in place. */
  totalRows?: number;
}

const sumHours = (items: readonly { hours: number }[]) => items.reduce((total, item) => total + Number(item.hours), 0);
const sumAmount = (items: readonly BillingRow[]) => items.reduce((total, row) => total + (row.amount ?? 0), 0);
const round = (value: number) => Math.round(value * 100) / 100;

export function billingTotals(rows: readonly BillingRow[]) {
  return {
    totalHours: sumHours(rows),
    billableHours: sumHours(rows.filter((row) => row.billable === 'Ja')),
    totalAmount: sumAmount(rows),
    unpricedHours: sumHours(rows.filter((row) => row.amount === null)),
  };
}

const PROJECT_HEADER = ['Aktivitetsnummer', 'Aktivitetstyp', 'Ekonomiskt projektnummer', 'OPEX-nummer', 'POB-nummer', 'Objektnummer', 'CI-nummer', 'Projekt', 'Kund', 'CAPEX', 'Projektledare', 'Startdatum', 'Slutdatum', 'Timbudget'];

function projectCells(project: BillingProject): (string | number)[] {
  const managers = project.managers
    .flatMap(({ profile }) => (profile ? [profile.full_name?.trim() || profile.email] : []))
    .sort((a, b) => a.localeCompare(b, 'sv'));
  return [
    project.activity_type?.code ?? '', project.activity_type?.name ?? '',
    project.economic_project_number ?? '', project.opex_project_number ?? '', project.pob_number ?? '',
    project.object_number ?? '', project.item?.ci_number ?? '',
    project.name, project.customer?.name ?? '', project.is_capex ? 'Ja' : 'Nej',
    managers.join(', '), new Date(project.created_at).toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' }), project.ended_on ?? '',
    project.budget_hours === null ? '' : Number(project.budget_hours),
  ];
}

/** Approved hours per project, activity and time type, with the project's attributes on every row. */
export function billingSheet(rows: readonly BillingRow[]): WorkbookSheet {
  const { totalHours, billableHours, totalAmount } = billingTotals(rows);
  const total = (label: string, billable: string, hours: number, amount: number) =>
    [label, ...PROJECT_HEADER.slice(1).map(() => ''), '', '', billable, '', '', round(hours), '', round(amount)];
  return {
    name: 'Debiteringsunderlag',
    totalRows: 2,
    rows: [
      [...PROJECT_HEADER, 'Aktivitet', 'Tidstyp', 'Debiterbar', 'Kategori', 'Faktor', 'Timmar', 'Timpris (kr)', 'Belopp (kr)'],
      ...rows.map((row) => [
        ...projectCells(row.project), row.activityName, row.timeType, row.billable, row.category, row.factor,
        round(row.hours), row.hourlyRate ?? '', row.amount === null ? '' : round(row.amount),
      ]),
      total('Totalt', '', totalHours, totalAmount),
      total('Varav debiterbart', 'Ja', billableHours, sumAmount(rows.filter((row) => row.billable === 'Ja'))),
    ],
  };
}

type StatusHours = Record<BillingStatus, number>;
const noHours = (): StatusHours => ({ approved: 0, submitted: 0, returned: 0, draft: 0 });

/** All reported time in the period per project, whatever its status, with absence on a row of its own. */
export function summarySheet(
  entries: readonly BillingEntry[],
  absences: readonly { status: BillingStatus; hours: number }[],
  approvedRows: readonly BillingRow[],
  projects: readonly BillingProject[],
): WorkbookSheet {
  const byProject = new Map<string, StatusHours>();
  const total = noHours();
  for (const entry of entries) {
    if (!entry.project_id) continue;
    const hours = byProject.get(entry.project_id) ?? noHours();
    hours[entry.status] += Number(entry.hours);
    total[entry.status] += Number(entry.hours);
    byProject.set(entry.project_id, hours);
  }
  const absence = noHours();
  for (const entry of absences) {
    absence[entry.status] += Number(entry.hours);
    total[entry.status] += Number(entry.hours);
  }
  const line = (lead: string[], hours: StatusHours, approved: readonly BillingRow[] | null) => [
    ...lead, round(hours.approved), approved ? round(billingTotals(approved).billableHours) : '',
    round(hours.submitted), round(hours.returned), round(hours.draft),
    round(hours.approved + hours.submitted + hours.returned + hours.draft),
    approved ? round(sumAmount(approved)) : '',
  ];
  const number = (project: BillingProject) => project.economic_project_number ?? project.opex_project_number ?? '';
  const code = (project: BillingProject) => project.activity_type?.code ?? '';
  return {
    name: 'Summering',
    totalRows: 1,
    rows: [
      ['Aktivitetsnummer', 'Aktivitetstyp', 'Projektnummer', 'Projekt', 'Kund', 'Godkända timmar', 'Varav debiterbara', 'Inskickade timmar', 'Återsända timmar', 'Timmar i utkast', 'Totalt inrapporterat', 'Belopp för godkänt (kr)'],
      ...projects.filter((project) => byProject.has(project.id))
        .sort((a, b) => Number(!code(a)) - Number(!code(b)) || code(a).localeCompare(code(b)) || a.name.localeCompare(b.name, 'sv') || a.id.localeCompare(b.id))
        .map((project) => line(
          [code(project), project.activity_type?.name ?? '', number(project), project.name, project.customer?.name ?? ''],
          byProject.get(project.id) ?? noHours(),
          approvedRows.filter((row) => row.project.id === project.id),
        )),
      ...(absences.length > 0 ? [line(['', '', '', 'Frånvaro', ''], absence, null)] : []),
      line(['Totalt', '', '', '', ''], total, approvedRows),
    ],
  };
}

const personCells = (person: MonthlyApprovalPerson) => [person.name, person.email, person.organizationName ?? ''];
const weekHours = (person: MonthlyApprovalPerson) => round(sumHours(person.weeks));

/** People whose every week in the period is approved, and people with weeks left, naming those weeks. */
export function approvalSheets(people: readonly MonthlyApprovalPerson[]): [WorkbookSheet, WorkbookSheet] {
  const done = people.filter((person) => person.weeks.length > 0 && person.weeks.every((week) => week.status === 'approved'));
  const left = people.filter((person) => person.weeks.some((week) => week.status !== 'approved'));
  const weekStarts = [...new Set(left.flatMap((person) => person.weeks.map((week) => week.weekStart)))].sort();
  return [
    {
      name: 'Helt godkända',
      rows: [
        ['Namn', 'E-post', 'Organisation', 'Godkända veckor', 'Veckor', 'Timmar hela veckor inkl. frånvaro'],
        ...done.map((person) => [...personCells(person), person.weeks.length, person.weeks.map((week) => weekLabel(week.weekStart)).join(', '), weekHours(person)]),
      ],
    },
    {
      name: 'Ej helt godkända',
      rows: [
        ['Namn', 'E-post', 'Organisation', 'Veckor som inte är godkända', 'Antal ej godkända', 'Antal godkända', ...weekStarts.map(weekLabel), 'Timmar hela veckor inkl. frånvaro'],
        ...left.map((person) => {
          const counts = monthlyWeekCounts(person.weeks);
          const status = new Map(person.weeks.map((week) => [week.weekStart, WEEK_STATUS_LABELS[week.status]]));
          return [
            ...personCells(person),
            person.weeks.filter((week) => week.status !== 'approved').map((week) => weekLabel(week.weekStart)).join(', '),
            counts.unapproved, counts.approved,
            ...weekStarts.map((week) => status.get(week) ?? ''), weekHours(person),
          ];
        }),
      ],
    },
  ];
}
