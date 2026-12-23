import { describe, expect, it } from 'vitest';
import { filterEmployees, type Employee } from './employees';

const employees: Employee[] = [
  { id: '1', name: 'Anna Berg', email: 'anna.berg@example.se', organizationName: 'Drift', teamName: 'Plattform', lastSignInAt: null, lastTimeRegisteredAt: null },
  { id: '2', name: 'Åke Lind', email: 'ake.lind@example.se', organizationName: 'Servicedesk', teamName: 'Nätverk', lastSignInAt: null, lastTimeRegisteredAt: null },
  { id: '3', name: 'Anna Lind', email: 'anna.lind@example.se', organizationName: null, teamName: null, lastSignInAt: null, lastTimeRegisteredAt: null },
];

describe('filterEmployees', () => {
  it('returns everyone for an empty search', () => {
    expect(filterEmployees(employees, '  ')).toHaveLength(3);
  });

  it('requires every search word to match, regardless of case', () => {
    expect(filterEmployees(employees, 'ANNA lind').map((employee) => employee.id)).toEqual(['3']);
  });

  it('searches e-mail, organization and team too', () => {
    expect(filterEmployees(employees, 'ake.lind').map((employee) => employee.id)).toEqual(['2']);
    expect(filterEmployees(employees, 'drift').map((employee) => employee.id)).toEqual(['1']);
    expect(filterEmployees(employees, 'plattform').map((employee) => employee.id)).toEqual(['1']);
    expect(filterEmployees(employees, 'NÄTVERK').map((employee) => employee.id)).toEqual(['2']);
  });

  it('returns nothing when no one matches', () => {
    expect(filterEmployees(employees, 'saknas')).toEqual([]);
  });
});
