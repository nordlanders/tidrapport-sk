import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Briefcase, FileSpreadsheet, Loader2 } from 'lucide-react';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { KPIBlock, StatusBadge } from '@/design-system/sundsvall-design-system-e0288b';
import { ProjectBudgetMeter } from '@/components/projects/project-budget-meter';
import { useAuth } from '@/hooks/useAuth';
import { formatNumber } from '@/lib/format-number';
import { formatKronor } from '@/lib/hourly-rates';
import { getProjectToday } from '@/lib/project-dates';
import { parseProjectStatusFilter } from '@/lib/project-filter';
import {
  PORTFOLIO_BUDGET_FILTERS, PORTFOLIO_BUDGET_LABELS, PORTFOLIO_COST_FILTERS, PORTFOLIO_COST_LABELS,
  filterPortfolio, parsePortfolioBudgetFilter, parsePortfolioCostFilter, portfolioCostLabel,
  portfolioActivityTypes, portfolioManagerNames, summarizePortfolio, type PortfolioFilters,
} from '@/lib/portfolio';
import { exportPortfolioToExcel, fetchPortfolio } from '@/lib/portfolio-service';

type FilterKey = 'q' | 'status' | 'cost' | 'budget' | 'manager' | 'activityType';

export default function PortfolioPage() {
  const { user, canViewPortfolio } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: projects = [], isPending, error } = useQuery({
    queryKey: ['project-portfolio', user?.id],
    queryFn: fetchPortfolio,
    enabled: Boolean(user) && canViewPortfolio,
  });

  const filters: PortfolioFilters = useMemo(() => ({
    search: searchParams.get('q') ?? '',
    status: parseProjectStatusFilter(searchParams.get('status')),
    cost: parsePortfolioCostFilter(searchParams.get('cost')),
    budget: parsePortfolioBudgetFilter(searchParams.get('budget')),
    manager: searchParams.get('manager') ?? 'all',
    activityType: searchParams.get('activityType') ?? 'all',
  }), [searchParams]);

  const filtered = useMemo(() => filterPortfolio(projects, filters), [projects, filters]);
  const summary = useMemo(() => summarizePortfolio(filtered), [filtered]);
  const managers = useMemo(() => portfolioManagerNames(projects), [projects]);
  const activityTypes = useMemo(() => portfolioActivityTypes(projects), [projects]);
  const hasFilters = filters.search !== '' || filters.status !== 'active'
    || filters.cost !== 'all' || filters.budget !== 'all' || filters.manager !== 'all' || filters.activityType !== 'all';

  function setFilter(key: FilterKey, value: string) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === '' || (key === 'status' ? value === 'active' : value === 'all')) next.delete(key); else next.set(key, value);
      return next;
    }, { replace: true });
  }

  function clearFilters() {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      (['q', 'status', 'cost', 'budget', 'manager', 'activityType'] as const).forEach((key) => next.delete(key));
      return next;
    }, { replace: true });
  }

  return (
    <ProtectedPage requirePortfolio>
      <div className="space-y-6 fade-in">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-h1-sm">Projektportfölj</h1>
            <p className="text-muted-foreground mt-1">
              Samlad bild av projektens timbudget, nedlagda tid och kostnad. All registrerad tid sedan projektstart räknas. Objekt och CI ingår inte. Projekt vars aktivitetstyp är avstängd för portföljen ingår inte.
            </p>
          </div>
          <Button
            variant="outline"
            className="gap-2"
            disabled={filtered.length === 0}
            onClick={() => exportPortfolioToExcel(filtered, getProjectToday())}
          >
            <FileSpreadsheet className="h-4 w-4" /> Exportera till Excel
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="pt-6">
              <KPIBlock label="Projekt i urvalet" value={formatNumber(summary.projectCount, 0)} unit="st" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <KPIBlock label="Total timbudget" value={formatNumber(summary.budgetHours, 0)} unit="timmar" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <KPIBlock
                label="Nedlagd tid"
                value={formatNumber(summary.totalHours, 0)}
                unit="timmar"
              />
              <p className="text-small text-dark-secondary mt-2">
                {summary.usedPercent === null
                  ? 'Inget projekt i urvalet har timbudget'
                  : `${formatNumber(summary.usedPercent, 0)} % av budgeten förbrukad`}
              </p>
              <p className="text-small text-dark-secondary">Kostnad: {formatKronor(summary.cost)}</p>
              {summary.unpricedHours > 0 && (
                <p className="text-small text-dark-secondary">{formatNumber(summary.unpricedHours, 2)} timmar saknar timpris och ingår inte.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <KPIBlock
                label="Budget överskriden"
                value={formatNumber(summary.exceededCount, 0)}
                unit="projekt"
              />
              <p className="text-small text-dark-secondary mt-2">
                {`${formatNumber(summary.warningCount, 0)} nära taket · ${formatNumber(summary.withoutBudgetCount, 0)} saknar timbudget`}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-primary" />
              {filters.status === 'active' ? 'Aktiva projekt' : filters.status === 'ended' ? 'Avslutade projekt' : 'Alla projekt'}
            </CardTitle>
            <CardDescription>{`${filtered.length} av ${projects.length} projekt`}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6 mb-4">
              <div className="space-y-2">
                <label className="sk-form-label" htmlFor="pp-search">Sök projekt</label>
                <input
                  className="sk-form-input sk-form-input-md w-full"
                  id="pp-search"
                  type="search"
                  placeholder="Namn, kund, nummer eller projektledare"
                  value={filters.search}
                  onChange={(event) => setFilter('q', event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="sk-form-label" htmlFor="pp-status">Status</label>
                <select id="pp-status" className="sk-form-select sk-form-select-md w-full" value={filters.status} onChange={(event) => setFilter('status', event.target.value)}>
                  <option value="active">Aktiva</option>
                  <option value="all">Alla</option>
                  <option value="ended">Avslutade</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="sk-form-label" htmlFor="pp-cost">Kostnadstyp</label>
                <select id="pp-cost" className="sk-form-select sk-form-select-md w-full" value={filters.cost} onChange={(event) => setFilter('cost', event.target.value)}>
                  {PORTFOLIO_COST_FILTERS.map((option) => <option key={option} value={option}>{PORTFOLIO_COST_LABELS[option]}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="sk-form-label" htmlFor="pp-activity-type">Aktivitetstyp</label>
                <select id="pp-activity-type" className="sk-form-select sk-form-select-md w-full" value={filters.activityType} onChange={(event) => setFilter('activityType', event.target.value)}>
                  <option value="all">Alla aktivitetstyper</option>
                  {filters.activityType !== 'all' && !activityTypes.includes(filters.activityType) && <option value={filters.activityType}>{filters.activityType}</option>}
                  {activityTypes.map((activityType) => <option key={activityType} value={activityType}>{activityType}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="sk-form-label" htmlFor="pp-budget">Budgetstatus</label>
                <select id="pp-budget" className="sk-form-select sk-form-select-md w-full" value={filters.budget} onChange={(event) => setFilter('budget', event.target.value)}>
                  {PORTFOLIO_BUDGET_FILTERS.map((option) => <option key={option} value={option}>{PORTFOLIO_BUDGET_LABELS[option]}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="sk-form-label" htmlFor="pp-manager">Projektledare</label>
                <select id="pp-manager" className="sk-form-select sk-form-select-md w-full" value={filters.manager} onChange={(event) => setFilter('manager', event.target.value)}>
                  <option value="all">Alla projektledare</option>
                  {filters.manager !== 'all' && !managers.includes(filters.manager) && <option value={filters.manager}>{filters.manager}</option>}
                  {managers.map((manager) => <option key={manager} value={manager}>{manager}</option>)}
                </select>
              </div>
            </div>

            {error ? (
              <p role="alert" className="text-center py-8">Portföljen kunde inte hämtas. Ladda om sidan och försök igen.</p>
            ) : isPending ? (
              <div className="flex items-center justify-center py-8" role="status" aria-label="Laddar projektportföljen">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-8">
                <p className="text-center text-muted-foreground">
                  {projects.length === 0 ? 'Det finns inga projekt att visa ännu.' : 'Inga projekt matchar urvalet.'}
                </p>
                {hasFilters && <Button variant="outline" onClick={clearFilters}>Rensa filter</Button>}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table aria-label="Projektportfölj">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Projekt</TableHead>
                      <TableHead>Aktivitetstyp</TableHead>
                      <TableHead>Projektledare</TableHead>
                      <TableHead className="text-right">Timbudget</TableHead>
                      <TableHead className="text-right">Nedlagd tid</TableHead>
                      <TableHead className="text-right">Denna månad</TableHead>
                      <TableHead className="text-right">Kostnad</TableHead>
                      <TableHead>Förbrukning</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((project) => {
                      const costLabel = portfolioCostLabel(project);
                      return (
                        <TableRow key={project.id}>
                          <TableCell className="align-top">
                            <div className="flex flex-col gap-1">
                              <span className="font-semibold">{project.name}</span>
                              {project.customerName && <span className="text-small text-dark-secondary">{project.customerName}</span>}
                              <div className="flex flex-wrap gap-2">
                                {costLabel && <StatusBadge status={project.isCapex ? 'warning' : 'info'}>{costLabel}</StatusBadge>}
                                {project.pobNumber && <StatusBadge status="neutral">POB {project.pobNumber}</StatusBadge>}
                                {!project.active && <StatusBadge status="neutral">Avslutat{project.endedOn ? ` ${project.endedOn}` : ''}</StatusBadge>}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="align-top">{project.activityType ?? 'Ej angiven'}</TableCell>
                          <TableCell className="align-top">
                            {project.managerNames.length > 0 ? project.managerNames.join(', ') : 'Ingen utsedd'}
                          </TableCell>
                          <TableCell className="align-top text-right tabular-nums">
                            {project.budgetHours == null ? '–' : formatNumber(project.budgetHours, 2)}
                          </TableCell>
                          <TableCell className="align-top text-right tabular-nums">{formatNumber(project.totalHours, 2)}</TableCell>
                          <TableCell className="align-top text-right tabular-nums">{formatNumber(project.monthHours, 2)}</TableCell>
                          <TableCell className="align-top text-right tabular-nums">
                            <span className="whitespace-nowrap">{formatKronor(project.cost)}</span>
                            {project.unpricedHours > 0 && <span className="block text-small text-dark-secondary">{formatNumber(project.unpricedHours, 2)} h utan timpris</span>}
                          </TableCell>
                          <TableCell className="align-top">
                            {project.budgetHours == null
                              ? 'Ingen timbudget angiven'
                              : <ProjectBudgetMeter usedHours={project.totalHours} budgetHours={project.budgetHours} />}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}
