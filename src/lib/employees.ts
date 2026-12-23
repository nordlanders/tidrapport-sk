export interface Employee {
  id: string;
  name: string;
  email: string;
  organizationName: string | null;
  lastSignInAt: string | null;
  lastTimeRegisteredAt: string | null;
}

/** Narrows the list by name, e-post or organization; every search word has to match. Never widens what the database returned. */
export function filterEmployees(employees: readonly Employee[], search: string): Employee[] {
  const words = search.toLocaleLowerCase('sv').split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...employees];
  return employees.filter((employee) => {
    const haystack = `${employee.name} ${employee.email} ${employee.organizationName ?? ''}`.toLocaleLowerCase('sv');
    return words.every((word) => haystack.includes(word));
  });
}
