/** Returns today's date in the municipality's time zone, regardless of browser time zone. */
export function getProjectToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

/** An explicit end date wins; deactivating without one defaults to today. */
export function resolveProjectEndDate(active: boolean, endDate: string, today = getProjectToday()): string | null {
  return endDate || (active ? null : today);
}

/** Planned closures take effect at the start of the end date in Stockholm. */
export function isProjectActive(active: boolean, endDate: string | null, today = getProjectToday()): boolean {
  return active && (!endDate || endDate > today);
}

/** Choosing a future end date schedules closure instead of closing immediately. */
export function resolveProjectActive(active: boolean, endDate: string, today = getProjectToday()): boolean {
  return endDate ? endDate > today : active;
}