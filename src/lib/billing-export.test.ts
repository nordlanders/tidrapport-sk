import { describe, expect, it } from 'vitest';
import { approvalSheets, billingSheet, billingTotals, buildBillingRows, summarySheet, type BillingProject, type BillingStatus } from './billing-export';
import type { MonthlyApprovalPerson, MonthlyWeekStatus } from './monthly-approval';

const project = (id: string, values: Partial<BillingProject> = {}): BillingProject => ({
  id, name: id, is_capex: false, economic_project_number: null, opex_project_number: null, pob_number: null, object_number: null, customer: null,
  budget_hours: null, created_at: '2026-01-15T10:00:00Z', ended_on: null, activity_type: null, item: null, managers: [], ...values,
});
const timeTypes = [
  { id: 'billable', code: 'normal', billable: true },
  { id: 'internal', code: 'normal', billable: false },
  { id: 'overtime', code: 'overtime_simple', billable: true },
];
const entry = (project_id: string, time_type_id: string | null, hours: number, time_type = 'normal', status: BillingStatus = 'approved') => ({ status, project_id, activity_id: 'a', hours, time_type, time_type_id, employment_type: 'employee', factor: 1, hourly_rate: 100, amount: hours * 100 });
const activities = new Map([['a', 'Utveckling']]);

describe('billing export', () => {
  it('includes all project hours, billable or not, also without customer or project number', () => {
    const projects = [project('Kund', { customer: { name: 'Vård' } }), project('Opex', { opex_project_number: '12345' }), project('Pob', { pob_number: '1234567' }), project('Intern')];
    const rows = buildBillingRows([entry('Kund', 'billable', 1), entry('Opex', 'internal', 2), entry('Pob', 'billable', 4), entry('Intern', 'internal', 8)], timeTypes, projects, activities);
    expect(billingTotals(rows)).toMatchObject({ totalHours: 15, billableHours: 5 });
    expect(rows.map((row) => row.project.name).sort()).toEqual(['Intern', 'Kund', 'Opex', 'Pob']);
  });
  it('keeps billable and non-billable hours on the same activity on separate rows', () => {
    const rows = buildBillingRows([entry('P', 'billable', 1.5), entry('P', 'billable', 1), entry('P', 'internal', 3)], timeTypes, [project('P')], activities);
    expect(rows.map((row) => [row.billable, row.hours])).toEqual([['Ja', 2.5], ['Nej', 3]]);
  });
  it('separates categories and prices, and reports hours without a price', () => {
    const base = entry('P', 'billable', 2);
    const rows = buildBillingRows([
      { ...base, hourly_rate: 650, amount: 1300 },
      { ...base, hourly_rate: 700, amount: 1400 },
      { ...base, employment_type: 'consultant', hourly_rate: null, amount: null },
    ], timeTypes, [project('P')], activities);
    expect(rows.map((row) => [row.category, row.hourlyRate, row.amount])).toEqual([['Anställd', 650, 1300], ['Anställd', 700, 1400], ['Konsult', null, null]]);
    expect(billingTotals(rows)).toMatchObject({ totalHours: 6, totalAmount: 2700, unpricedHours: 2 });
  });
  it('marks older hours as unknown when the time type is ambiguous', () => {
    const rows = buildBillingRows([entry('P', null, 1), entry('P', null, 2, 'overtime_simple')], timeTypes, [project('P')], activities);
    expect(rows.map((row) => [row.timeType, row.billable])).toEqual([['normal', 'Okänd'], ['overtime_simple', 'Ja']]);
  });
  it('fails instead of leaving out hours when a project is missing', () => {
    expect(() => buildBillingRows([entry('Borta', 'billable', 1)], timeTypes, [], activities)).toThrow('kunde inte hämtas');
  });

  const byHeader = (sheet: { rows: (string | number)[][] }, row: number) =>
    Object.fromEntries(sheet.rows[0].map((header, column) => [header, sheet.rows[row][column]]));

  it('shows the project attributes, such as the activity number, on every row', () => {
    const rows = buildBillingRows([entry('P', 'billable', 2)], timeTypes, [project('P', {
      activity_type: { code: '0160', name: 'Overhead kostnader' }, ended_on: '2026-12-01', budget_hours: 40, item: { ci_number: '7654321' },
      managers: [{ profile: { full_name: 'Eva Berg', email: 'eva@example.com' } }],
    })], activities);
    const sheet = billingSheet(rows);
    expect(byHeader(sheet, 1)).toMatchObject({
      Aktivitetsnummer: '0160', Aktivitetstyp: 'Overhead kostnader', 'CI-nummer': '7654321', Projektledare: 'Eva Berg',
      Startdatum: '2026-01-15', Slutdatum: '2026-12-01', Timbudget: 40, Timmar: 2, 'Belopp (kr)': 200,
    });
    expect(byHeader(sheet, 2)).toMatchObject({ Aktivitetsnummer: 'Totalt', Timmar: 2, 'Belopp (kr)': 200 });
  });

  it('bills only approved hours but summarizes all reported time', () => {
    const entries = [entry('P', 'billable', 2), entry('P', 'internal', 3), entry('P', 'billable', 4, 'normal', 'submitted'), entry('P', 'billable', 1, 'normal', 'draft')];
    const rows = buildBillingRows(entries, timeTypes, [project('P')], activities);
    expect(billingTotals(rows).totalHours).toBe(5);
    const sheet = summarySheet(entries, [{ status: 'approved', hours: 8 }], rows, [project('P')]);
    expect(byHeader(sheet, 1)).toMatchObject({ Projekt: 'P', 'Godkända timmar': 5, 'Varav debiterbara': 2, 'Inskickade timmar': 4, 'Timmar i utkast': 1, 'Totalt inrapporterat': 10, 'Belopp för godkänt (kr)': 500 });
    expect(byHeader(sheet, 2)).toMatchObject({ Projekt: 'Frånvaro', 'Totalt inrapporterat': 8 });
    expect(byHeader(sheet, 3)).toMatchObject({ Aktivitetsnummer: 'Totalt', 'Totalt inrapporterat': 18 });
  });

  it('splits people by whether every week is approved and names the weeks that are not', () => {
    const person = (name: string, statuses: MonthlyWeekStatus[]): MonthlyApprovalPerson => ({
      userId: name, name, email: `${name}@example.com`, organizationId: null, organizationName: null,
      weeks: statuses.map((status, index) => ({ weekStart: ['2026-11-02', '2026-11-09', '2026-11-16'][index], weekEnd: '', status, hours: 40 })),
    });
    const [done, left] = approvalSheets([person('Klar', ['approved', 'approved', 'approved']), person('Kvar', ['approved', 'missing', 'submitted']), person('Tom', [])]);
    expect(done.rows.slice(1).map((row) => row[0])).toEqual(['Klar']);
    expect(left.rows).toHaveLength(2);
    expect(byHeader(left, 1)).toMatchObject({ Namn: 'Kvar', 'Veckor som inte är godkända': 'v. 46, v. 47', 'v. 45': 'Godkänd', 'v. 46': 'Ingen tid', 'v. 47': 'Inskickad' });
  });
});
