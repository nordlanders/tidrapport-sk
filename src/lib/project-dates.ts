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