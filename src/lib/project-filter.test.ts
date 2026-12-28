import { describe, expect, it } from "vitest";
import { PROJECT_TYPES, assignmentChanges, canAssignProject, canManageProjectType, filterProjects, selectableProjectTypes, isObjectProjectType, parseProjectStatusFilter, parseProjectTypeFilter, projectTypeLabel } from "./project-filter";
import type { FilterableProject, ProjectFilters } from "./project-filter";

const base: FilterableProject = {
  name: "",
  description: null,
  economic_project_number: null,
  pob_number: null,
  project_type: null,
  is_public: false,
  customerName: null,
  organizationIds: [],
  isActive: true,
};

const projects: FilterableProject[] = [
  { ...base, name: "Drift e-tjänster", project_type: "line", organizationIds: ["org-a"] },
  { ...base, name: "Nytt ärendesystem", project_type: "development", organizationIds: ["org-b"], pob_number: "1234567" },
  { ...base, name: "Intern administration", is_public: true },
  { ...base, name: "Avslutad förstudie", project_type: "development", isActive: false, customerName: "Kultur och fritid" },
];

const all: ProjectFilters = { search: "", type: "all", status: "all", organizationId: "all" };
const names = (filters: Partial<ProjectFilters>): string[] =>
  filterProjects(projects, { ...all, ...filters }).map((p) => p.name);

describe("filterProjects", () => {
  it('uses one shared type for system, service and object', () => {
    const type = 'object';
    const label = 'System, tjänst eller objekt';
    expect(PROJECT_TYPES).toEqual(['line', 'development', 'object', 'shared', 'manager']);
    const items = [
      { ...base, name: 'Digital arbetsplats', project_type: type },
      { ...base, name: 'Övrig utveckling', project_type: 'development' },
    ];
    expect(filterProjects(items, { ...all, type })).toEqual([items[0]]);
    expect(filterProjects(items, { ...all, search: label })).toEqual([items[0]]);
    expect(filterProjects(items, { ...all, type: 'unset' })).toEqual([]);
    expect(parseProjectTypeFilter(type)).toBe(type);
    expect(projectTypeLabel(type)).toBe(label);
    expect(isObjectProjectType(type)).toBe(true);
    for (const search of ['system', 'tjänst', 'objekt']) {
      expect(filterProjects(items, { ...all, search })).toEqual([items[0]]);
    }
    for (const retiredType of ['system', 'service']) {
      expect(parseProjectTypeFilter(retiredType)).toBe('all');
      expect(isObjectProjectType(retiredType)).toBe(false);
    }
  });
  it('finds object-linked projects by type and number', () => {
    const items = [{ ...base, name: 'Digital arbetsplats', linked_entity_type: 'system', object_number: '0123456' }];
    expect(filterProjects(items, { ...all, search: '0123456' })).toEqual(items);
    expect(filterProjects(items, { ...all, search: 'SYSTEM' })).toEqual(items);
    expect(filterProjects(items, { ...all, search: '9999999' })).toEqual([]);
  });
  it('filters and searches shared projects as a distinct type without changing access', () => {
    const items = [
      { ...base, name: 'Intern samordning', project_type: 'shared', organizationIds: ['org-a'] },
      { ...base, name: 'Öppen drift', project_type: 'line', is_public: true },
    ];
    expect(parseProjectTypeFilter('shared')).toBe('shared');
    expect(filterProjects(items, { ...all, type: 'shared' })).toEqual([items[0]]);
    expect(filterProjects(items, { ...all, search: 'GEMENSAMT' })).toEqual([items[0]]);
    expect(filterProjects(items, { ...all, type: 'unset' })).toEqual([]);
    expect(filterProjects(items, { ...all, type: 'shared', organizationId: 'org-b' })).toEqual([]);
    expect(isObjectProjectType('shared')).toBe(false);
  });
  it("returns every project without filters", () => {
    expect(names({})).toHaveLength(4);
  });
  it("finds line projects", () => {
    expect(names({ type: "line" })).toEqual(["Drift e-tjänster"]);
  });
  it("finds development projects", () => {
    expect(names({ type: "development" })).toEqual(["Nytt ärendesystem", "Avslutad förstudie"]);
  });
  it("finds projects without a type", () => {
    expect(names({ type: "unset" })).toEqual(["Intern administration"]);
  });
  it("searches name, customer and numbers regardless of case", () => {
    expect(names({ search: "ÄRENDE" })).toEqual(["Nytt ärendesystem"]);
    expect(names({ search: "kultur" })).toEqual(["Avslutad förstudie"]);
    expect(names({ search: "1234567" })).toEqual(["Nytt ärendesystem"]);
  });
  it("searches on the type label", () => {
    expect(names({ search: "linje" })).toEqual(["Drift e-tjänster"]);
  });
  it("finds OPEX by number and cost type without including CAPEX", () => {
    const items = [
      { ...base, name: "Drift", opex_project_number: "12345", is_capex: false },
      { ...base, name: "Investering", economic_project_number: "92345", is_capex: true },
    ];
    expect(filterProjects(items, { ...all, search: "12345" }).map(p => p.name)).toEqual(["Drift"]);
    expect(filterProjects(items, { ...all, search: "opex" }).map(p => p.name)).toEqual(["Drift"]);
    expect(filterProjects(items, { ...all, search: "capex" }).map(p => p.name)).toEqual(["Investering"]);
  });
  it("finds the creator by name without matching unknown historical creators", () => {
    const items = [
      { ...base, name: "Projekt A", created_by_name: "Mikael Nordlander" },
      { ...base, name: "Projekt B", created_by_name: "Anna Andersson" },
      { ...base, name: "Äldre projekt", created_by_name: null },
    ];
    expect(filterProjects(items, { ...all, search: " NORDLANDER " }).map(p => p.name)).toEqual(["Projekt A"]);
    expect(filterProjects(items, { ...all, search: "anna" }).map(p => p.name)).toEqual(["Projekt B"]);
  });
  it("separates active and ended projects", () => {
    expect(names({ status: "ended" })).toEqual(["Avslutad förstudie"]);
    expect(names({ status: "active" })).toHaveLength(3);
  });
  it("shows what an organization can see, including projects open to all", () => {
    expect(names({ organizationId: "org-a" })).toEqual(["Drift e-tjänster", "Intern administration"]);
  });
  it("combines filters", () => {
    expect(names({ type: "development", status: "active", organizationId: "org-b" })).toEqual(["Nytt ärendesystem"]);
  });
});

describe("filter parsing", () => {
  it("uses the default for unknown values", () => {
    expect(parseProjectTypeFilter("something")).toBe("all");
    expect(parseProjectTypeFilter(null)).toBe("all");
    expect(parseProjectStatusFilter("x")).toBe("active");
  });
  it("defaults to active projects without hiding the explicit all option", () => {
    expect(parseProjectStatusFilter(null)).toBe("active");
    expect(names({ status: parseProjectStatusFilter(null) })).toEqual(["Drift e-tjänster", "Nytt ärendesystem", "Intern administration"]);
    expect(names({ status: parseProjectStatusFilter("all") })).toHaveLength(4);
  });
  it("keeps known values", () => {
    expect(parseProjectTypeFilter("line")).toBe("line");
    expect(parseProjectTypeFilter("unset")).toBe("unset");
    expect(parseProjectStatusFilter("ended")).toBe("ended");
  });
});

describe("projectTypeLabel", () => {
  it('does not require object numbering for line, development or unspecified types', () => {
    for (const type of ['line', 'development', 'shared', 'none', null, 'unknown']) {
      expect(isObjectProjectType(type)).toBe(false);
    }
  });
  it("labels known types in Swedish and nothing else", () => {
    expect(projectTypeLabel("line")).toBe("Linje");
    expect(projectTypeLabel("development")).toBe("Utvecklingsprojekt");
    expect(projectTypeLabel(null)).toBeNull();
  });
});

describe("project maintenance rights", () => {
  it("lets line managers maintain every project except shared ones", () => {
    expect(canManageProjectType("line", false)).toBe(true);
    expect(canManageProjectType("development", false)).toBe(true);
    expect(canManageProjectType("object", false)).toBe(true);
    expect(canManageProjectType("manager", false)).toBe(true);
    expect(projectTypeLabel("manager")).toBe("Chef");
    expect(canManageProjectType(null, false)).toBe(true);
    expect(canManageProjectType("shared", false)).toBe(false);
  });
  it("lets administrators maintain shared projects", () => {
    expect(canManageProjectType("shared", true)).toBe(true);
  });
  it("offers the shared type to administrators only", () => {
    expect(selectableProjectTypes(false)).toEqual(["line", "development", "object", "manager"]);
    expect(selectableProjectTypes(true)).toEqual([...PROJECT_TYPES]);
  });
});

describe("project assignments", () => {
  const project = { created_by: "creator", managers: [{ user_id: "leader" }] };

  it("lets administrators assign on every project", () => {
    expect(canAssignProject(project, "someone", true)).toBe(true);
  });

  it("lets a line manager assign on a project they created or lead, and on a new project", () => {
    expect(canAssignProject(project, "creator", false)).toBe(true);
    expect(canAssignProject(project, "leader", false)).toBe(true);
    expect(canAssignProject(null, "someone", false)).toBe(true);
  });

  it("stops a line manager from assigning on someone else's project", () => {
    expect(canAssignProject(project, "someone", false)).toBe(false);
    expect(canAssignProject(project, null, false)).toBe(false);
  });

  it("writes only added and removed assignments", () => {
    expect(assignmentChanges(["a", "b"], ["b", "c"])).toEqual({ added: ["c"], removed: ["a"] });
    expect(assignmentChanges(["a", "b"], ["b", "a"])).toEqual({ added: [], removed: [] });
    expect(assignmentChanges([], ["a", "a"])).toEqual({ added: ["a"], removed: [] });
  });
});
