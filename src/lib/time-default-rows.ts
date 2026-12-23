interface ProjectRow {
  is_absence: boolean;
  project_id: string | null;
  activity_id: string | null;
}

// Only discard empty template placeholders, never saved time entries.
export function withoutRedundantProjectPlaceholders<T extends ProjectRow>(
  templates: readonly T[],
  entries: readonly ProjectRow[],
): T[] {
  const projectsWithActivities = new Set(
    [...entries, ...templates]
      .filter(row => !row.is_absence && row.project_id && row.activity_id)
      .map(row => row.project_id),
  );
  return templates.filter(row =>
    row.is_absence || !row.project_id || !!row.activity_id || !projectsWithActivities.has(row.project_id),
  );
}

export function shouldSeedDefaultProject(
  projectId: string,
  entries: readonly ProjectRow[],
  templates: readonly ProjectRow[],
): boolean {
  return ![...entries, ...templates].some(row => !row.is_absence && row.project_id === projectId);
}