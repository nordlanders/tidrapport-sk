import { describe, expect, it } from 'vitest';
import {
  filterMonthlyApprovalPeople,
  groupMonthlyApprovalRows,
  isFutureMonth,
  monthlyWeekCounts,
  parseMonthParam,
  summarizeMonthlyApproval,
  toMonthlyWeekStatus,
  type MonthlyApprovalRow,
} from './monthly-approval';

const row = (overrides: Partial<MonthlyApprovalRow> = {}): MonthlyApprovalRow => ({
  userId: 'user-1',
  fullName: 'Anna Andersson',
  email: 'anna@example.se',
  organizationId: 'org-1',
  organizationName: 'Produktion',
  week: { weekStart: '2026-12-07', weekEnd: '2026-12-13', status: 'approved', hours: 8 },
  ...overrides,
});

describe('monthly approval report', () => {
  it('keeps empty weeks visible as missing time', () => {
    const [person] = groupMonthlyApprovalRows([
      row({ week: { weekStart: '2026-12-07', weekEnd: '2026-12-13', status: 'missing', hours: 0 } }),
      row({ week: { weekStart: '2026-12-14', weekEnd: '2026-12-20', status: 'approved', hours: 40 } }),
    ]);
    expect(person.weeks.map((week) => week.status)).toEqual(['missing', 'approved']);
    expect(monthlyWeekCounts(person.weeks)).toMatchObject({ total: 2, approved: 1, missing: 1, unapproved: 1 });
  });

  it('distinguishes mixed weeks from fully approved weeks', () => {
    const counts = monthlyWeekCounts([
      { weekStart: '2026-12-07', weekEnd: '2026-12-13', status: 'mixed', hours: 12 },
      { weekStart: '2026-12-14', weekEnd: '2026-12-20', status: 'approved', hours: 40 },
    ]);
    expect(counts).toMatchObject({ mixed: 1, approved: 1, unapproved: 1 });
    expect(toMonthlyWeekStatus('unknown')).toBe('mixed');
  });

  it('summarizes the selected people and their week statuses', () => {
    const people = groupMonthlyApprovalRows([
      row(),
      row({ userId: 'user-2', fullName: 'Bo Berg', email: 'bo@example.se', week: { weekStart: '2026-12-07', weekEnd: '2026-12-13', status: 'submitted', hours: 40 } }),
      row({ userId: 'user-2', fullName: 'Bo Berg', email: 'bo@example.se', week: { weekStart: '2026-12-14', weekEnd: '2026-12-20', status: 'returned', hours: 20 } }),
    ]);
    expect(summarizeMonthlyApproval(people)).toEqual({ people: 2, submitted: 1, draft: 0, returned: 1, missing: 0, mixed: 0 });
  });

  it('filters on organization and every search word', () => {
    const people = groupMonthlyApprovalRows([
      row(),
      row({ userId: 'user-2', fullName: 'Bo Berg', email: 'bo@example.se', organizationId: 'org-2', organizationName: 'Digitalisering' }),
    ]);
    expect(filterMonthlyApprovalPeople(people, 'anna produktion', 'all').map((person) => person.userId)).toEqual(['user-1']);
    expect(filterMonthlyApprovalPeople(people, '', 'org-2').map((person) => person.userId)).toEqual(['user-2']);
  });

  it('accepts only real months and rejects future months', () => {
    expect(parseMonthParam('2026-02', '2026-12')).toBe('2026-02');
    expect(parseMonthParam('2026-13', '2026-12')).toBe('2026-12');
    expect(isFutureMonth('2027-01', '2026-12')).toBe(true);
    expect(isFutureMonth('2026-12', '2026-12')).toBe(false);
  });
});
