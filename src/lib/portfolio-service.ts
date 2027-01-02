import * as XLSX from 'xlsx';
import { supabase } from '@/integrations/supabase/client';
import {
  PORTFOLIO_EXPORT_HEADERS, isPortfolioProject, portfolioExportRows, type PortfolioProject,
} from './portfolio';

const PAGE_SIZE = 1000;

async function fetchPortfolioCosts(): Promise<Map<string, { cost: number; unpricedHours: number }>> {
  const costs = new Map<string, { cost: number; unpricedHours: number }>();
  for (;;) {
    const { data, error } = await supabase.rpc('portfolio_costs').range(costs.size, costs.size + PAGE_SIZE - 1);
    if (error) throw error;
    if (!data?.length) return costs;
    for (const row of data) costs.set(row.project_id, { cost: Number(row.cost), unpricedHours: Number(row.unpriced_hours) });
  }
}

/** Totals per project for the portfolio overview. The database refuses callers without a portfolio role. */
export async function fetchPortfolio(): Promise<PortfolioProject[]> {
  const costs = await fetchPortfolioCosts();
  const projects: PortfolioProject[] = [];
  let rowOffset = 0;
  for (;;) {
    const { data, error } = await supabase.rpc('project_portfolio_with_activity_types')
      .range(rowOffset, rowOffset + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = data ?? [];
    projects.push(...rows.filter((row) => isPortfolioProject(row.project_type)).map((row) => ({
      id: row.project_id,
      name: row.name,
      projectType: row.project_type,
      activityType: row.activity_type ?? null,
      active: row.active,
      endedOn: row.ended_on,
      customerName: row.customer_name,
      isCapex: row.is_capex,
      economicProjectNumber: row.economic_project_number,
      opexProjectNumber: row.opex_project_number,
      pobNumber: row.pob_number,
      linkedEntityType: row.linked_entity_type,
      objectNumber: row.object_number,
      budgetHours: row.budget_hours == null ? null : Number(row.budget_hours),
      totalHours: Number(row.total_hours),
      monthHours: Number(row.month_hours),
      managerNames: row.manager_names ?? [],
      cost: costs.get(row.project_id)?.cost ?? 0,
      unpricedHours: costs.get(row.project_id)?.unpricedHours ?? 0,
    })));
    rowOffset += rows.length;
    if (rows.length === 0) return projects;
  }
}

export function exportPortfolioToExcel(projects: PortfolioProject[], date: string): void {
  const sheet = XLSX.utils.aoa_to_sheet([[...PORTFOLIO_EXPORT_HEADERS], ...portfolioExportRows(projects)]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Projektportfölj');
  XLSX.writeFile(book, `projektportfolj_${date}.xlsx`);
}
