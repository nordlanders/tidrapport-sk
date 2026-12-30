import { format, getISOWeek, parseISO } from 'date-fns';
import { sv } from 'date-fns/locale';

export const MONTHLY_WEEK_STATUSES = ['approved', 'submitted', 'draft', 'returned', 'missing', 'mixed'] as const;
export type MonthlyWeekStatus = (typeof MONTHLY_WEEK_STATUSES)[number];

export interface MonthlyApprovalWeek {
  weekStart: string;
  weekEnd: string;
  status: MonthlyWeekStatus;
  hours: number;
}

export interface MonthlyApprovalRow {
  userId: string;
  fullName: string | null;
  email: string;
  organizationId: string | null;
  organizationName: string | null;
  week: MonthlyApprovalWeek;
}

export interface MonthlyApprovalPerson {
  userId: string;
  name: string;
  email: string;
  organizationId: string | null;
  organizationName: string | null;
  weeks: MonthlyApprovalWeek[];
}

export interface MonthlyWeekCounts {
  total: number;
  approved: number;
  submitted: number;
  draft: number;
  returned: number;
  missing: number;
  mixed: number;
  unapproved: number;
}

export interface MonthlyApprovalSummary {
  people: number;
  submitted: number;
  draft: number;
  returned: number;
  missing: number;
  mixed: number;
}

export function toMonthlyWeekStatus(value: string): MonthlyWeekStatus {
  return MONTHLY_WEEK_STATUSES.includes(value as MonthlyWeekStatus) ? value as MonthlyWeekStatus : 'mixed';
}

export function groupMonthlyApprovalRows(rows: readonly MonthlyApprovalRow[]): MonthlyApprovalPerson[] {
  const people = new Map<string, MonthlyApprovalPerson>();
  for (const row of rows) {
    const person = people.get(row.userId) ?? {
      userId: row.userId,
      name: row.fullName?.trim() || row.email,
      email: row.email,
      organizationId: row.organizationId,
      organizationName: row.organizationName,
      weeks: [],
    };
    person.weeks.push(row.week);
    people.set(row.userId, person);
  }
  return [...people.values()]
    .map((person) => ({ ...person, weeks: [...person.weeks].sort((a, b) => a.weekStart.localeCompare(b.weekStart)) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'sv') || (a.organizationName ?? '').localeCompare(b.organizationName ?? '', 'sv'));
}

export function monthlyWeekCounts(weeks: readonly MonthlyApprovalWeek[]): MonthlyWeekCounts {
  const counts = { approved: 0, submitted: 0, draft: 0, returned: 0, missing: 0, mixed: 0 };
  for (const week of weeks) counts[week.status] += 1;
  return { ...counts, total: weeks.length, unapproved: weeks.length - counts.approved };
}

export function summarizeMonthlyApproval(people: readonly MonthlyApprovalPerson[]): MonthlyApprovalSummary {
  return people.reduce<MonthlyApprovalSummary>((summary, person) => {
    const counts = monthlyWeekCounts(person.weeks);
    return {
      people: summary.people + 1,
      submitted: summary.submitted + counts.submitted,
      draft: summary.draft + counts.draft,
      returned: summary.returned + counts.returned,
      missing: summary.missing + counts.missing,
      mixed: summary.mixed + counts.mixed,
    };
  }, { people: 0, submitted: 0, draft: 0, returned: 0, missing: 0, mixed: 0 });
}

export function parseMonthParam(value: string | null, fallback: string): string {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : fallback;
}

export function isFutureMonth(month: string, currentMonth: string): boolean {
  return month > currentMonth;
}

export function formatMonthLabel(month: string): string {
  return format(parseISO(`${month}-01`), 'MMMM yyyy', { locale: sv });
}

export function weekLabel(weekStart: string): string {
  return `v. ${getISOWeek(parseISO(weekStart))}`;
}

export const WEEK_STATUS_LABELS: Record<MonthlyWeekStatus, string> = {
  approved: 'Godkänd',
  submitted: 'Inskickad',
  draft: 'Utkast',
  returned: 'Återsänd',
  missing: 'Ingen tid',
  mixed: 'Blandade statusar',
};

export function weekStatusBadge(status: MonthlyWeekStatus): 'neutral' | 'info' | 'success' | 'warning' | 'error' {
  switch (status) {
    case 'approved': return 'success';
    case 'submitted': return 'info';
    case 'returned': return 'error';
    case 'draft':
    case 'mixed': return 'warning';
    case 'missing': return 'neutral';
  }
}

export function filterMonthlyApprovalPeople(
  people: readonly MonthlyApprovalPerson[],
  search: string,
  organizationId: string,
): MonthlyApprovalPerson[] {
  const terms = search.trim().toLocaleLowerCase('sv-SE').split(/\s+/).filter(Boolean);
  return people.filter((person) => {
    if (organizationId !== 'all' && person.organizationId !== organizationId) return false;
    if (terms.length === 0) return true;
    const values = [person.name, person.email, person.organizationName ?? ''].map((value) => value.toLocaleLowerCase('sv-SE'));
    return terms.every((term) => values.some((value) => value.includes(term)));
  });
}
