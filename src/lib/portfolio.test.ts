import { describe, expect, it } from 'vitest';
import {
  canAdjustTimeReports, canViewPortfolio, filterPortfolio, isPortfolioProject, portfolioExportRows, summarizePortfolio,
  type PortfolioFilters, type PortfolioProject,
} from './portfolio';

const project = (overrides: Partial<PortfolioProject>): PortfolioProject => ({
  id: 'p', name: 'Projekt', projectType: null, activityType: null, active: true, endedOn: null, customerName: null,
  isCapex: false, economicProjectNumber: null, opexProjectNumber: null, pobNumber: null,
  linkedEntityType: null, objectNumber: null, budgetHours: null, totalHours: 0, monthHours: 0,
  managerNames: [], cost: 0, unpricedHours: 0, ...overrides,
});

const filters = (overrides: Partial<PortfolioFilters> = {}): PortfolioFilters => ({
  search: '', status: 'active', cost: 'all', budget: 'all', manager: 'all', activityType: 'all', ...overrides,
});

describe('portfolio access', () => {
  it('is open to administrators, line managers and portfolio managers', () => {
    expect(canViewPortfolio(['admin'])).toBe(true);
    expect(canViewPortfolio(['line_manager'])).toBe(true);
    expect(canViewPortfolio(['portfolio_manager'])).toBe(true);
  });

  it('is closed to employees and approvers', () => {
    expect(canViewPortfolio([])).toBe(false);
    expect(canViewPortfolio(['employee', 'approver'])).toBe(false);
  });
});

describe('portfolio scope', () => {
  it('covers ordinary projects, including those without a legacy type', () => {
    expect(isPortfolioProject('development')).toBe(true);
    expect(isPortfolioProject('line')).toBe(true);
    expect(isPortfolioProject('shared')).toBe(true);
    expect(isPortfolioProject('manager')).toBe(true);
    expect(isPortfolioProject(null)).toBe(true);
    expect(isPortfolioProject('object')).toBe(false);
  });
});

describe('adjusting time reports', () => {
  it('is allowed for line managers and administrators only', () => {
    expect(canAdjustTimeReports(['line_manager'])).toBe(true);
    expect(canAdjustTimeReports(['admin'])).toBe(true);
    expect(canAdjustTimeReports(['approver'])).toBe(false);
    expect(canAdjustTimeReports(['portfolio_manager'])).toBe(false);
  });
});

describe('filterPortfolio', () => {
  const capex = project({ id: 'c', name: 'Nytt ärendesystem', activityType: '1160 – Overheadkostnader', isCapex: true, economicProjectNumber: '91234', budgetHours: 100, totalHours: 120, managerNames: ['Anna Berg'] });
  const opex = project({ id: 'o', name: 'Förvaltning', activityType: '1914 – Bastjänst IT infrastruktur', opexProjectNumber: '12345', budgetHours: 100, totalHours: 85 });
  const plain = project({ id: 'n', name: 'Internt arbete', totalHours: 10 });
  const ended = project({ id: 'e', name: 'Avslutat projekt', active: false, budgetHours: 50, totalHours: 10 });
  const all = [capex, opex, plain, ended];

  it('shows active projects by default', () => {
    expect(filterPortfolio(all, filters()).map((p) => p.id)).toEqual(['c', 'o', 'n']);
    expect(filterPortfolio(all, filters({ status: 'ended' })).map((p) => p.id)).toEqual(['e']);
  });

  it('filters on budget status with the warning at 80 %', () => {
    expect(filterPortfolio(all, filters({ budget: 'exceeded' })).map((p) => p.id)).toEqual(['c']);
    expect(filterPortfolio(all, filters({ budget: 'warning' })).map((p) => p.id)).toEqual(['o']);
    expect(filterPortfolio(all, filters({ budget: 'none' })).map((p) => p.id)).toEqual(['n']);
    expect(filterPortfolio(all, filters({ budget: 'ok', status: 'all' })).map((p) => p.id)).toEqual(['e']);
  });

  it('filters and searches on activity type', () => {
    expect(filterPortfolio(all, filters({ activityType: '1160 – Overheadkostnader' })).map((p) => p.id)).toEqual(['c']);
    expect(filterPortfolio(all, filters({ search: '1914' })).map((p) => p.id)).toEqual(['o']);
  });

  it('filters on cost classification, project manager and number search', () => {
    expect(filterPortfolio(all, filters({ cost: 'capex' })).map((p) => p.id)).toEqual(['c']);
    expect(filterPortfolio(all, filters({ cost: 'none' })).map((p) => p.id)).toEqual(['n']);
    expect(filterPortfolio(all, filters({ manager: 'Anna Berg' })).map((p) => p.id)).toEqual(['c']);
    expect(filterPortfolio(all, filters({ search: '12345' })).map((p) => p.id)).toEqual(['o']);
  });
});

describe('summarizePortfolio', () => {
  it('sums budgets and hours and counts deviations', () => {
    const summary = summarizePortfolio([
      project({ budgetHours: 100, totalHours: 120 }),
      project({ budgetHours: 100, totalHours: 80 }),
      project({ totalHours: 40 }),
    ]);
    expect(summary).toMatchObject({
      projectCount: 3, budgetHours: 200, totalHours: 240, budgetedHours: 200,
      usedPercent: 100, warningCount: 1, exceededCount: 1, withoutBudgetCount: 1,
    });
  });

  it('has no usage share when no project has a budget', () => {
    expect(summarizePortfolio([project({ totalHours: 5 })]).usedPercent).toBeNull();
  });
});

describe('portfolioExportRows', () => {
  it('writes budget, hours and status per project', () => {
    const [row] = portfolioExportRows([project({ name: 'Förvaltning', activityType: '1160 – Overheadkostnader', cost: 55250, unpricedHours: 1, opexProjectNumber: '12345', budgetHours: 100, totalHours: 85, monthHours: 12.5, managerNames: ['Anna Berg', 'Lars Ek'] })]);
    expect(row).toEqual(['Förvaltning', 'Ej angiven', '1160 – Overheadkostnader', 'Aktivt', null, 'OPEX 12345', null, 'Anna Berg, Lars Ek', 100, 85, 85, 'Nära taket', 12.5, 55250, 1]);
  });
});
