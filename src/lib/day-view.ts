/** Step used by the plus and minus buttons in the mobile day view. */
export const HOUR_STEP = 0.5;
/** Upper limit for one time entry, the same limit the week table enforces. */
export const MAX_HOURS_PER_ENTRY = 16;

/** Index of a date within its week when the week starts on Monday (Monday = 0, Sunday = 6). */
export function weekdayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

/** Moves hours to the next half hour in the given direction, kept between 0 and the entry limit. */
export function stepHours(current: number, direction: 1 | -1): number {
  const base = Number.isFinite(current) ? current : 0;
  const steps = base / HOUR_STEP;
  const next = direction === 1
    ? (Math.floor(steps + 1e-9) + 1) * HOUR_STEP
    : (Math.ceil(steps - 1e-9) - 1) * HOUR_STEP;
  return Math.min(MAX_HOURS_PER_ENTRY, Math.max(0, next));
}

/** Reads hours typed with a decimal comma or point. Empty means 0; anything else invalid gives null. */
export function parseHoursInput(raw: string): number | null {
  const value = raw.trim().replace(',', '.');
  if (value === '') return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/** Text shown in an hours field: empty for 0, otherwise a decimal comma. */
export function formatHoursInput(value: number): string {
  return value === 0 ? '' : String(value).replace('.', ',');
}

export interface DayProjectGroup<T> {
  projectId: string;
  rows: T[];
}

/** Groups work rows by project in order of first appearance; rows without a project stay unassigned. */
export function groupWorkRowsByProject<T extends { project_id: string | null }>(
  workRows: T[],
): { groups: DayProjectGroup<T>[]; unassigned: T[] } {
  const groups: DayProjectGroup<T>[] = [];
  const byProject = new Map<string, DayProjectGroup<T>>();
  const unassigned: T[] = [];

  for (const row of workRows) {
    if (!row.project_id) {
      unassigned.push(row);
      continue;
    }
    let group = byProject.get(row.project_id);
    if (!group) {
      group = { projectId: row.project_id, rows: [] };
      byProject.set(row.project_id, group);
      groups.push(group);
    }
    group.rows.push(row);
  }

  return { groups, unassigned };
}
