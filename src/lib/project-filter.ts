// Project type and the search/filter rules for the project administration list.
import { LINKED_ENTITY_LABELS } from './project-cost-type';

export const PROJECT_TYPES = ['line', 'development', 'object', 'shared', 'manager'] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  line: 'Linje',
  development: 'Utvecklingsprojekt',
  object: 'System, tjänst eller objekt',
  shared: 'Gemensamt',
  manager: 'Chef',
};

/** Shared projects are maintained by administrators only; mirrors `can_manage_project_type` in the database. */
export const canManageProjectType = (projectType: string | null | undefined, isAdmin: boolean): boolean =>
  isAdmin || projectType !== 'shared';

/**
 * Members, organizations and project managers are changed by administrators, or by a line manager
 * on a project they created or already lead; mirrors `can_assign_project` in the database.
 */
export const canAssignProject = (
  project: { created_by: string | null; managers: { user_id: string }[] } | null,
  userId: string | null | undefined,
  isAdmin: boolean,
): boolean => {
  if (isAdmin || project === null) return true;
  if (!userId) return false;
  return project.created_by === userId || project.managers.some((manager) => manager.user_id === userId);
};

/** The ids to insert and delete to turn one assignment list into another, leaving unchanged ones untouched. */
export const assignmentChanges = (before: string[], after: string[]): { added: string[]; removed: string[] } => {
  const previous = new Set(before);
  const next = new Set(after);
  return {
    added: [...next].filter((id) => !previous.has(id)),
    removed: [...previous].filter((id) => !next.has(id)),
  };
};

/** Manager projects are always selectable for line managers; mirrors `project_open_to_user` in the database. */
export const MANAGER_PROJECT_TYPE: ProjectType = 'manager';

/** The project types the user may choose when creating or editing a project. */
export const selectableProjectTypes = (isAdmin: boolean): ProjectType[] =>
  PROJECT_TYPES.filter((type) => canManageProjectType(type, isAdmin));

export const isObjectProjectType = (value: string | null | undefined): value is 'object' =>
  value === 'object';

export type ProjectTypeFilter = 'all' | 'unset' | ProjectType;
export type ProjectStatusFilter = 'all' | 'active' | 'ended';

export interface ProjectFilters {
  search: string;
  type: ProjectTypeFilter;
  status: ProjectStatusFilter;
  /** 'all' or the id of an organization that must be able to see the project. */
  organizationId: string;
}

export interface FilterableProject {
  name: string;
  description: string | null;
  economic_project_number: string | null;
  opex_project_number?: string | null;
  linked_entity_type?: string | null;
  object_number?: string | null;
  is_capex?: boolean;
  pob_number: string | null;
  project_type: string | null;
  is_public: boolean;
  customerName: string | null;
  created_by_name?: string | null;
  organizationIds: string[];
  isActive: boolean;
}

export const isProjectType = (value: string | null | undefined): value is ProjectType =>
  PROJECT_TYPES.some((type) => type === value);

export const projectTypeLabel = (value: string | null | undefined): string | null =>
  isProjectType(value) ? PROJECT_TYPE_LABELS[value] : null;

export const parseProjectTypeFilter = (value: string | null): ProjectTypeFilter =>
  value === 'unset' || isProjectType(value) ? value : 'all';

export const parseProjectStatusFilter = (value: string | null): ProjectStatusFilter =>
  value === 'all' || value === 'active' || value === 'ended' ? value : 'active';

const matchesSearch = (project: FilterableProject, search: string): boolean => {
  const needle = search.trim().toLocaleLowerCase('sv');
  if (!needle) return true;
  return [
    project.name,
    project.description,
    project.customerName,
    project.created_by_name,
    project.economic_project_number,
    project.opex_project_number,
    project.object_number,
    project.linked_entity_type ? LINKED_ENTITY_LABELS[project.linked_entity_type] : null,
    project.opex_project_number ? 'OPEX' : project.is_capex ? 'CAPEX' : null,
    project.pob_number,
    projectTypeLabel(project.project_type),
  ].some((field) => field?.toLocaleLowerCase('sv').includes(needle));
};

const matchesType = (project: FilterableProject, type: ProjectTypeFilter): boolean => {
  if (type === 'all') return true;
  if (type === 'unset') return !isProjectType(project.project_type);
  return project.project_type === type;
};

const matchesStatus = (project: FilterableProject, status: ProjectStatusFilter): boolean =>
  status === 'all' || (status === 'active') === project.isActive;

/** A project open to all users is visible to every organization. */
const matchesOrganization = (project: FilterableProject, organizationId: string): boolean =>
  organizationId === 'all' || project.is_public || project.organizationIds.includes(organizationId);

export const filterProjects = <T extends FilterableProject>(projects: T[], filters: ProjectFilters): T[] =>
  projects.filter(
    (project) =>
      matchesSearch(project, filters.search) &&
      matchesType(project, filters.type) &&
      matchesStatus(project, filters.status) &&
      matchesOrganization(project, filters.organizationId),
  );
