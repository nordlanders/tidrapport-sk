// Selection rules for approving several submitted weeks at once.
export interface WeekGroup<T extends { id: string }> {
  userId: string;
  weekStart: string;
  items: T[];
}

export const weekGroupKey = (group: { userId: string; weekStart: string }): string =>
  `${group.userId}::${group.weekStart}`;

/** Entry ids of the selected weeks only; weeks that are no longer listed are ignored. */
export function entryIdsForSelectedWeeks<T extends { id: string }>(groups: WeekGroup<T>[], selected: ReadonlySet<string>): string[] {
  return groups.filter((group) => selected.has(weekGroupKey(group))).flatMap((group) => group.items.map((item) => item.id));
}

/** Drops selections for weeks that have left the list, for example after another approver handled them. */
export function pruneSelection(groups: { userId: string; weekStart: string }[], selected: ReadonlySet<string>): Set<string> {
  const listed = new Set(groups.map(weekGroupKey));
  return new Set([...selected].filter((key) => listed.has(key)));
}

export function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) chunks.push(items.slice(index, index + size));
  return chunks;
}

export interface SearchableUser { full_name: string | null; email: string }

/**
 * Weeks whose owner matches every search term in name or email. An empty search keeps all weeks.
 * Only narrows the weeks the reviewer may already see; never adds access.
 */
export function filterWeeksByUser<G extends { userId: string }>(
  groups: G[],
  usersById: Readonly<Record<string, SearchableUser | undefined>>,
  search: string,
): G[] {
  const terms = search.trim().toLocaleLowerCase('sv-SE').split(/\s+/).filter(Boolean);
  if (terms.length === 0) return groups;
  return groups.filter((group) => {
    const user = usersById[group.userId];
    const text = [user?.full_name, user?.email].filter(Boolean).join(' ').toLocaleLowerCase('sv-SE');
    return terms.every((term) => text.includes(term));
  });
}
