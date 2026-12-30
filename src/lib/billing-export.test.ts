import { describe, expect, it } from 'vitest';
import { buildBillingCsv, buildBillingRows, type BillingProject } from './billing-export';

const project = (id: string, values: Partial<BillingProject> = {}): BillingProject => ({
  id, name: id, is_capex: false, economic_project_number: null, opex_project_number: null, pob_number: null, object_number: null, customer: null, ...values,
});
const timeTypes = [
  { id: 'billable', code: 'normal', billable: true },
  { id: 'internal', code: 'normal', billable: false },
  { id: 'overtime', code: 'overtime_simple', billable: true },
];
const entry = (project_id: string, time_type_id: string | null, hours: number, time_type = 'normal') => ({ project_id, activity_id: 'a', hours, time_type, time_type_id, employment_type: 'employee', factor: 1, hourly_rate: 100, amount: hours * 100 });
const activities = new Map([['a', 'Utveckling']]);

describe('billing export', () => {
  it('includes all project hours, billable or not, also without customer or project number', () => {
    const projects = [project('Kund', { customer: { name: 'Vård' } }), project('Opex', { opex_project_number: '12345' }), project('Pob', { pob_number: '1234567' }), project('Intern')];
    const rows = buildBillingRows([entry('Kund', 'billable', 1), entry('Opex', 'internal', 2), entry('Pob', 'billable', 4), entry('Intern', 'internal', 8)], timeTypes, projects, activities);
    const result = buildBillingCsv(rows);
    expect(result).toMatchObject({ totalHours: 15, billableHours: 5 });
    expect(result.csv).toContain(';Opex;;Nej;Utveckling;normal;"2,00";Nej;12345;;;Anställd;"1,00";"100,00";"200,00"');
    expect(result.csv).toContain(';Pob;;Nej;Utveckling;normal;"4,00";Ja;;1234567;;Anställd;"1,00";"100,00";"400,00"');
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
    expect(buildBillingCsv(rows)).toMatchObject({ totalHours: 6, totalAmount: 2700, unpricedHours: 2 });
  });
  it('marks older hours as unknown when the time type is ambiguous', () => {
    const rows = buildBillingRows([entry('P', null, 1), entry('P', null, 2, 'overtime_simple')], timeTypes, [project('P')], activities);
    expect(rows.map((row) => [row.timeType, row.billable])).toEqual([['normal', 'Okänd'], ['overtime_simple', 'Ja']]);
  });
  it('fails instead of leaving out hours when a project is missing', () => {
    expect(() => buildBillingRows([entry('Borta', 'billable', 1)], timeTypes, [], activities)).toThrow('kunde inte hämtas');
  });
});
