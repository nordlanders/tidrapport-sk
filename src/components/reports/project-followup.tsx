import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ProjectBudgetMeter } from '@/components/projects/project-budget-meter';
import { fetchProjectHours } from '@/lib/project-followup-service';
import type { ManagedProject } from '@/lib/project-followup-service';
import { fetchProjectCost } from '@/lib/project-cost-service';
import { employmentTypeLabel, formatKronor } from '@/lib/hourly-rates';
import { formatNumber } from '@/lib/format-number';

interface ManagedProjectsCardProps {
  projects: ManagedProject[];
  selectedId: string;
  onSelect: (projectId: string) => void;
}

/** Overview for a project manager: every project they lead, with registered hours and budget. */
export function ManagedProjectsCard({ projects, selectedId, onSelect }: ManagedProjectsCardProps) {
  const ids = projects.map((project) => project.id);
  const { data: hours = {}, error } = useQuery({
    queryKey: ['project-hours', ids],
    queryFn: () => fetchProjectHours(ids),
    enabled: ids.length > 0,
  });
  if (projects.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Projekt du leder</CardTitle>
        <CardDescription>Som projektledare ser du all tid som rapporterats på dessa projekt.</CardDescription>
      </CardHeader>
      <CardContent>
        {error && <p role="alert">Timmarna kunde inte hämtas. Ladda om sidan och försök igen.</p>}
        <ul className="grid gap-3 md:grid-cols-2">
          {projects.map((project) => {
            const used = hours[project.id];
            return (
              <li key={project.id} className="border rounded-lg p-4 flex flex-col gap-3">
                <div>
                  <h3 className="font-semibold">{project.name}</h3>
                  {project.customer_name && <p className="text-sm text-muted-foreground">{project.customer_name}</p>}
                </div>
                {project.budget_hours != null
                  ? <ProjectBudgetMeter usedHours={used?.total ?? 0} budgetHours={project.budget_hours} />
                  : <p>{formatNumber(used?.total ?? 0, 2)} registrerade timmar · ingen timbudget angiven</p>}
                <p className="text-sm text-muted-foreground">
                  Väntar på godkännande: {formatNumber(used?.submitted ?? 0, 2)} h · Ej inskickat: {formatNumber((used?.draft ?? 0) + (used?.returned ?? 0), 2)} h
                </p>
                <div>
                  <Button variant="outline" size="sm" onClick={() => onSelect(project.id)} disabled={selectedId === project.id}>
                    {selectedId === project.id ? 'Visas i rapporten' : 'Visa rapport'}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

interface ProjectFollowupCardProps {
  projectId: string;
  projectName: string;
  budgetHours: number | null;
}

/** Whole-project follow-up, independent of the report period: hours per status and budget use. */
export function ProjectFollowupCard({ projectId, projectName, budgetHours }: ProjectFollowupCardProps) {
  const { data, isPending, error } = useQuery({
    queryKey: ['project-hours', [projectId]],
    queryFn: () => fetchProjectHours([projectId]),
  });
  const hours = data?.[projectId];
  const statuses: [string, number][] = [
    ['Godkänt', hours?.approved ?? 0],
    ['Inskickat', hours?.submitted ?? 0],
    ['Ej inskickat', hours?.draft ?? 0],
    ['Återsänt', hours?.returned ?? 0],
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Projektuppföljning</CardTitle>
        <CardDescription>{projectName} – alla registrerade timmar sedan projektets start, oavsett vald period.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error ? (
          <p role="alert">Uppföljningen kunde inte hämtas. Ladda om sidan och försök igen.</p>
        ) : isPending ? (
          <p className="text-muted-foreground">Hämtar uppföljning …</p>
        ) : (
          <>
            {budgetHours != null
              ? <ProjectBudgetMeter usedHours={hours?.total ?? 0} budgetHours={budgetHours} />
              : <p>{formatNumber(hours?.total ?? 0, 2)} registrerade timmar. Projektet har ingen timbudget.</p>}
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {statuses.map(([label, value]) => (
                <div key={label} className="stat-card">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="text-xl font-bold mono">{formatNumber(value, 2)} h</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </CardContent>
    </Card>
  );
}

interface ProjectCostCardProps {
  projectId: string;
  from: string;
  to: string;
  status: 'approved' | 'submitted' | 'draft' | 'all';
}

/** Cost of the time in the chosen period and status, split between employees and consultants. */
export function ProjectCostCard({ projectId, from, to, status }: ProjectCostCardProps) {
  const { data: rows = [], isPending, error } = useQuery({
    queryKey: ['project-cost', projectId, from, to, status],
    queryFn: () => fetchProjectCost(projectId, from, to, status),
    enabled: from !== '' && to !== '',
  });
  const unpriced = rows.reduce((sum, row) => sum + row.unpricedHours, 0);
  const amounts: [string, number][] = [
    ['Total kostnad', rows.reduce((sum, row) => sum + row.cost, 0)],
    ...rows.map((row): [string, number] => [employmentTypeLabel(row.employmentType), row.cost]),
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Kostnad</CardTitle>
        <CardDescription>Timmar gånger timpris för vald period och status. Övertid räknas upp med tidstypens faktor.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error ? (
          <p role="alert">Kostnaden kunde inte hämtas. Ladda om sidan och försök igen.</p>
        ) : isPending ? (
          <p className="text-muted-foreground">Hämtar kostnad …</p>
        ) : (
          <>
            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {amounts.map(([label, value]) => (
                <div key={label} className="stat-card">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="text-xl font-bold mono">{formatKronor(value)}</dd>
                </div>
              ))}
            </dl>
            {unpriced > 0 && <p>{formatNumber(unpriced, 2)} timmar saknar timpris och ingår inte i kostnaden.</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}
