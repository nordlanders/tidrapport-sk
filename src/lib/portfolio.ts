// Rules for the project portfolio overview: who may open it, how projects are filtered and how totals are summed.
import { budgetStatus, type BudgetLevel } from './project-budget';
import { projectCostLabel } from './project-cost-type';
import { projectTypeLabel, type ProjectStatusFilter } from './project-filter';

/** Roles that may open the portfolio overview. Mirrors the database function can_view_portfolio. */
export const PORTFOLIO_ROLES = ['admin', 'line_manager', 'portfolio_manager'] as const;

export const canViewPortfolio = (roles: readonly string[]): boolean =>
  PORTFOLIO_ROLES.some((role) => roles.includes(role));

/** Ordinary projects belong in the portfolio, including new projects without a legacy type. Mirrors the database's object/CI exclusion. */
export const isPortfolioProject = (projectType: string | null): boolean =>
  projectType !== 'object';

/** Line managers and administrators may adjust other people's time reports. */
export const canAdjustTimeReports = (roles: readonly string[]): boolean =>
  roles.includes('admin') || roles.includes('line_manager');

export interface PortfolioProject {
  id: string;
  name: string;
  projectType: string | null;
  activityType: string | null;
  active: boolean;
  endedOn: string | null;
  customerName: string | null;
  isCapex: boolean;
  economicProjectNumber: string | null;
  opexProjectNumber: string | null;
  pobNumber: string | null;
  linkedEntityType: string | null;
  objectNumber: string | null;
  budgetHours: number | null;
  totalHours: number;
  monthHours: number;
  managerNames: string[];
  /** Swedish kronor for all registered time that has a rate. */
  cost: number;
  /** Hours left out of the cost because no hourly rate applied. */
  unpricedHours: number;
}

export const PORTFOLIO_COST_FILTERS = ['all', 'capex', 'opex', 'pob', 'object', 'none'] as const;
export type PortfolioCostFilter = (typeof PORTFOLIO_COST_FILTERS)[number];

export const PORTFOLIO_COST_LABELS: Record<PortfolioCostFilter, string> = {
  all: 'Alla',
  capex: 'CAPEX',
  opex: 'OPEX',
  pob: 'POB',
  object: 'System, tjänst eller objekt',
  none: 'Ej klassificerade',
};

export const PORTFOLIO_BUDGET_FILTERS = ['all', 'ok', 'warning', 'exceeded', 'none'] as const;
export type PortfolioBudgetFilter = (typeof PORTFOLIO_BUDGET_FILTERS)[number];

export const PORTFOLIO_BUDGET_LABELS: Record<PortfolioBudgetFilter, string> = {
  all: 'Alla',
  ok: 'Inom budget',
  warning: 'Nära taket',
  exceeded: 'Budget överskriden',
  none: 'Saknar timbudget',
};

export interface PortfolioFilters {
  search: string;
  status: ProjectStatusFilter;
  cost: PortfolioCostFilter;
  budget: PortfolioBudgetFilter;
  /** 'all' or the exact name of a project manager. */
  manager: string;
  /** 'all' or the exact activity type label. */
  activityType: string;
}

export const parsePortfolioCostFilter = (value: string | null): PortfolioCostFilter =>
  PORTFOLIO_COST_FILTERS.find((option) => option === value) ?? 'all';

export const parsePortfolioBudgetFilter = (value: string | null): PortfolioBudgetFilter =>
  PORTFOLIO_BUDGET_FILTERS.find((option) => option === value) ?? 'all';

export const portfolioCostLabel = (project: PortfolioProject): string | null =>
  projectCostLabel({
    is_capex: project.isCapex,
    economic_project_number: project.economicProjectNumber,
    opex_project_number: project.opexProjectNumber,
    linked_entity_type: project.linkedEntityType,
    object_number: project.objectNumber,
  });

export const portfolioBudgetLevel = (project: PortfolioProject): BudgetLevel | null =>
  budgetStatus(project.totalHours, project.budgetHours)?.level ?? null;

const matchesCost = (project: PortfolioProject, cost: PortfolioCostFilter): boolean => {
  switch (cost) {
    case 'all': return true;
    case 'capex': return project.isCapex;
    case 'opex': return Boolean(project.opexProjectNumber);
    case 'pob': return Boolean(project.pobNumber);
    case 'object': return Boolean(project.linkedEntityType);
    case 'none':
      return !project.isCapex && !project.opexProjectNumber && !project.pobNumber && !project.linkedEntityType;
  }
};

const matchesBudget = (project: PortfolioProject, budget: PortfolioBudgetFilter): boolean => {
  if (budget === 'all') return true;
  const level = portfolioBudgetLevel(project);
  return budget === 'none' ? level === null : level === budget;
};

const matchesSearch = (project: PortfolioProject, search: string): boolean => {
  const needle = search.trim().toLocaleLowerCase('sv');
  if (!needle) return true;
  return [
    project.name,
    project.customerName,
    project.economicProjectNumber,
    project.opexProjectNumber,
    project.pobNumber,
    project.objectNumber,
    portfolioCostLabel(project),
    project.pobNumber ? 'POB' : null,
    projectTypeLabel(project.projectType),
    project.activityType,
    ...project.managerNames,
  ].some((field) => field?.toLocaleLowerCase('sv').includes(needle));
};

export const filterPortfolio = (projects: PortfolioProject[], filters: PortfolioFilters): PortfolioProject[] =>
  projects.filter((project) =>
    matchesSearch(project, filters.search)
    && (filters.status === 'all' || (filters.status === 'active') === project.active)
    && matchesCost(project, filters.cost)
    && matchesBudget(project, filters.budget)
    && (filters.manager === 'all' || project.managerNames.includes(filters.manager))
    && (filters.activityType === 'all' || project.activityType === filters.activityType));

export interface PortfolioSummary {
  projectCount: number;
  /** Sum of all hour budgets. */
  budgetHours: number;
  /** All registered hours, with or without a budget. */
  totalHours: number;
  /** Registered hours on projects that have a budget. */
  budgetedHours: number;
  /** Share of the combined budget used, in percent; null when no project has a budget. */
  usedPercent: number | null;
  warningCount: number;
  exceededCount: number;
  withoutBudgetCount: number;
  cost: number;
  unpricedHours: number;
}

export const summarizePortfolio = (projects: PortfolioProject[]): PortfolioSummary => {
  const summary: PortfolioSummary = {
    projectCount: projects.length, budgetHours: 0, totalHours: 0, budgetedHours: 0,
    usedPercent: null, warningCount: 0, exceededCount: 0, withoutBudgetCount: 0, cost: 0, unpricedHours: 0,
  };
  for (const project of projects) {
    summary.totalHours += project.totalHours;
    summary.cost += project.cost;
    summary.unpricedHours += project.unpricedHours;
    const level = portfolioBudgetLevel(project);
    if (level === null) {
      summary.withoutBudgetCount += 1;
      continue;
    }
    summary.budgetHours += project.budgetHours ?? 0;
    summary.budgetedHours += project.totalHours;
    if (level === 'warning') summary.warningCount += 1;
    if (level === 'exceeded') summary.exceededCount += 1;
  }
  if (summary.budgetHours > 0) summary.usedPercent = (summary.budgetedHours / summary.budgetHours) * 100;
  return summary;
};

export const portfolioManagerNames = (projects: PortfolioProject[]): string[] =>
  [...new Set(projects.flatMap((project) => project.managerNames))].sort((a, b) => a.localeCompare(b, 'sv'));

export const portfolioActivityTypes = (projects: PortfolioProject[]): string[] =>
  [...new Set(projects.map((project) => project.activityType).filter((value): value is string => value !== null))]
    .sort((a, b) => a.localeCompare(b, 'sv'));

export const PORTFOLIO_EXPORT_HEADERS = [
  'Projekt', 'Projekttyp', 'Aktivitetstyp', 'Status', 'Kund', 'Kostnadstyp', 'POB-nummer', 'Projektledare',
  'Timbudget', 'Nedlagd tid', 'Förbrukning (%)', 'Budgetstatus', 'Timmar denna månad', 'Kostnad (kr)', 'Timmar utan timpris',
] as const;

/** One spreadsheet row per project; numbers stay numeric so the spreadsheet formats them. */
export const portfolioExportRows = (projects: PortfolioProject[]): Array<Array<string | number | null>> =>
  projects.map((project) => {
    const status = budgetStatus(project.totalHours, project.budgetHours);
    return [
      project.name,
      projectTypeLabel(project.projectType) ?? 'Ej angiven',
      project.activityType ?? 'Ej angiven',
      project.active ? 'Aktivt' : 'Avslutat',
      project.customerName,
      portfolioCostLabel(project),
      project.pobNumber,
      project.managerNames.join(', '),
      project.budgetHours,
      project.totalHours,
      status ? Math.round(status.percent) : null,
      PORTFOLIO_BUDGET_LABELS[status?.level ?? 'none'],
      project.monthHours,
      project.cost,
      project.unpricedHours,
    ];
  });
