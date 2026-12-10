// Rules for projects that are billed through the POB system.

interface PobProject {
  pob_number: string | null;
}

interface BillableTimeType {
  id: string;
  code: string;
  billable: boolean;
}

/** A POB number consists of digits only and is at least 7 digits long. */
export const isValidPobNumber = (value: string): boolean => /^[0-9]{7,}$/.test(value);

/** A project with a POB number is billed. */
export const isPobProject = (project: PobProject | null | undefined): boolean =>
  !!project?.pob_number;

/** Billed projects only accept billable time types; other projects accept all. */
export const timeTypesForProject = <T extends BillableTimeType>(
  project: PobProject | null | undefined,
  timeTypes: T[],
): T[] => (isPobProject(project) ? timeTypes.filter((t) => t.billable) : timeTypes);

/**
 * Returns the time type id to use on the project: the current one when it is
 * allowed, otherwise the billable variant with the same code, otherwise the
 * first allowed type.
 */
export const allowedTimeTypeId = <T extends BillableTimeType>(
  project: PobProject | null | undefined,
  timeTypes: T[],
  currentId: string | null,
): string | null => {
  const allowed = timeTypesForProject(project, timeTypes);
  if (currentId === null || allowed.some((t) => t.id === currentId)) return currentId;
  const current = timeTypes.find((t) => t.id === currentId);
  const sameCode = allowed.find((t) => t.code === current?.code);
  return (sameCode ?? allowed[0])?.id ?? currentId;
};
