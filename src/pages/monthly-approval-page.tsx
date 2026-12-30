import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, FileCheck } from 'lucide-react';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState, KPIBlock, LoadingState, StatusBadge } from '@/design-system/sundsvall-design-system-e0288b';
import { useAuth } from '@/hooks/useAuth';
import { formatNumber } from '@/lib/format-number';
import { getProjectToday } from '@/lib/project-dates';
import { fetchMonthlyApprovalReport } from '@/lib/monthly-approval-service';
import {
  WEEK_STATUS_LABELS,
  filterMonthlyApprovalPeople,
  formatMonthLabel,
  isFutureMonth,
  monthlyWeekCounts,
  parseMonthParam,
  summarizeMonthlyApproval,
  weekLabel,
  weekStatusBadge,
  type MonthlyApprovalPerson,
} from '@/lib/monthly-approval';

const ALL_ORGANIZATIONS = 'all';

function WeekBadges({ person }: { person: MonthlyApprovalPerson }) {
  const incomplete = person.weeks.filter((week) => week.status !== 'approved');
  return (
    <div className="flex flex-wrap gap-[var(--sk-spacing-8)]">
      {incomplete.map((week) => (
        <StatusBadge key={week.weekStart} status={weekStatusBadge(week.status)}>
          {weekLabel(week.weekStart)} · {WEEK_STATUS_LABELS[week.status]}
        </StatusBadge>
      ))}
    </div>
  );
}

export default function MonthlyApprovalPage() {
  const { user, canViewApprovalReport } = useAuth();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const currentMonth = getProjectToday().slice(0, 7);
  const month = parseMonthParam(params.get('month'), currentMonth);
  const futureMonth = isFutureMonth(month, currentMonth);
  const organization = params.get('org') ?? ALL_ORGANIZATIONS;

  const report = useQuery({
    queryKey: ['monthly-approval-report', user?.id, month],
    queryFn: () => fetchMonthlyApprovalReport(month),
    enabled: Boolean(user) && canViewApprovalReport && !futureMonth,
  });
  const people = useMemo(() => report.data ?? [], [report.data]);
  const organizations = useMemo(() => {
    const options = new Map<string, string>();
    for (const person of people) {
      if (person.organizationId && person.organizationName) options.set(person.organizationId, person.organizationName);
    }
    return [...options.entries()].sort((a, b) => a[1].localeCompare(b[1], 'sv'));
  }, [people]);
  const visible = useMemo(() => filterMonthlyApprovalPeople(people, search, organization), [people, search, organization]);
  const summary = useMemo(() => summarizeMonthlyApproval(visible), [visible]);

  function updateParam(key: 'month' | 'org', value: string) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value === '' || (key === 'org' && value === ALL_ORGANIZATIONS)) next.delete(key);
      else next.set(key, value);
      return next;
    }, { replace: true });
  }

  function clearFilters() {
    setSearch('');
    updateParam('org', ALL_ORGANIZATIONS);
  }

  return (
    <ProtectedPage requireApprovalReport>
      <div className="space-y-[var(--sk-spacing-24)] fade-in">
        <div>
          <h1 className="text-h1-sm">Månadsuppföljning</h1>
          <p className="text-muted-foreground mt-[var(--sk-spacing-8)]">
            Personer med minst en vecka som ännu inte är helt godkänd. Chefer ser sina organisationer; ekonomi och administratörer ser alla.
          </p>
        </div>

        <Card>
          <CardContent className="pt-[var(--sk-spacing-24)]">
            <div className="grid gap-[var(--sk-spacing-16)] md:grid-cols-2">
              <div className="space-y-[var(--sk-spacing-8)]">
                <Label htmlFor="monthly-approval-month">Månad</Label>
                <Input
                  id="monthly-approval-month"
                  type="month"
                  value={month}
                  max={currentMonth}
                  onChange={(event) => updateParam('month', event.target.value)}
                />
              </div>
              <div className="space-y-[var(--sk-spacing-8)]">
                <Label htmlFor="monthly-approval-organization">Organisation</Label>
                <Select value={organization} onValueChange={(value) => updateParam('org', value)}>
                  <SelectTrigger id="monthly-approval-organization">
                    <SelectValue placeholder="Alla organisationer" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_ORGANIZATIONS}>Alla organisationer</SelectItem>
                    {organizations.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <p className="text-small text-dark-secondary mt-[var(--sk-spacing-16)]">
              En vecka är godkänd först när alla tidrader i hela veckan är godkända. Veckor som delar månad räknas i sin helhet; framtida veckor räknas inte.
            </p>
          </CardContent>
        </Card>

        {futureMonth ? (
          <EmptyState
            icon={<CalendarDays />}
            title="Framtida månader kan inte visas"
            description="Välj innevarande eller en tidigare månad."
          />
        ) : (
          <>
            <div className="grid gap-[var(--sk-spacing-16)] md:grid-cols-2 lg:grid-cols-4">
              <Card><CardContent className="pt-[var(--sk-spacing-24)]"><KPIBlock label="Personer i urvalet" value={formatNumber(summary.people, 0)} unit="personer" /></CardContent></Card>
              <Card><CardContent className="pt-[var(--sk-spacing-24)]"><KPIBlock label="Väntar på godkännande" value={formatNumber(summary.submitted, 0)} unit="veckor" /></CardContent></Card>
              <Card><CardContent className="pt-[var(--sk-spacing-24)]"><KPIBlock label="Ej inskickade veckor" value={formatNumber(summary.draft + summary.missing, 0)} unit="veckor" /></CardContent></Card>
              <Card><CardContent className="pt-[var(--sk-spacing-24)]"><KPIBlock label="Återsända veckor" value={formatNumber(summary.returned, 0)} unit="veckor" /></CardContent></Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-[var(--sk-spacing-8)]">
                  <FileCheck className="h-[var(--sk-spacing-20)] w-[var(--sk-spacing-20)] text-primary" />
                  Ej godkända rapporter
                </CardTitle>
                <CardDescription>
                  {report.isSuccess ? `${visible.length} av ${people.length} personer visas för ${formatMonthLabel(month)}.` : 'Rapporten visar bara personer med minst en ofullständig vecka.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-[var(--sk-spacing-16)]">
                <div className="space-y-[var(--sk-spacing-8)] max-w-md">
                  <Label htmlFor="monthly-approval-search">Sök person</Label>
                  <Input
                    id="monthly-approval-search"
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Namn eller e-post"
                    autoComplete="off"
                  />
                </div>

                {report.error ? (
                  <EmptyState
                    title="Månadsuppföljningen kunde inte hämtas"
                    description="Försök igen. Om felet kvarstår, ladda om sidan."
                    action={<Button variant="outline" onClick={() => void report.refetch()}>Försök igen</Button>}
                  />
                ) : report.isPending ? (
                  <LoadingState label="Hämtar månadsuppföljningen" />
                ) : people.length === 0 ? (
                  <EmptyState
                    title="Inga ej godkända rapporter"
                    description={`Det finns inga ofullständiga rapporter för ${formatMonthLabel(month)} i din åtkomst.`}
                  />
                ) : visible.length === 0 ? (
                  <EmptyState
                    title="Ingen person matchar"
                    description="Ändra sökningen eller organisationsfiltret."
                    action={<Button variant="outline" onClick={clearFilters}>Rensa filter</Button>}
                  />
                ) : (
                  <>
                    <ul className="md:hidden space-y-[var(--sk-spacing-16)]" aria-label="Ej godkända månadsrapporter">
                      {visible.map((person) => {
                        const counts = monthlyWeekCounts(person.weeks);
                        return (
                          <li key={person.userId} className="border rounded-cards p-[var(--sk-spacing-16)] space-y-[var(--sk-spacing-12)]">
                            <div>
                              <h2 className="text-h4-sm">{person.name}</h2>
                              {person.email !== person.name && <p className="text-small text-dark-secondary break-all">{person.email}</p>}
                              <p className="text-small text-dark-secondary">{person.organizationName ?? 'Ingen organisation'}</p>
                            </div>
                            <div className="text-small text-dark-secondary">
                              {counts.approved} av {counts.total} veckor godkända
                            </div>
                            <WeekBadges person={person} />
                          </li>
                        );
                      })}
                    </ul>
                    <div className="hidden md:block overflow-x-auto">
                      <Table aria-label="Ej godkända månadsrapporter">
                        <TableHeader>
                          <TableRow>
                            <TableHead>Namn</TableHead>
                            <TableHead>Organisation</TableHead>
                            <TableHead>Ej godkända veckor</TableHead>
                            <TableHead>Godkända veckor</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {visible.map((person) => {
                            const counts = monthlyWeekCounts(person.weeks);
                            return (
                              <TableRow key={person.userId}>
                                <TableCell>
                                  <div>{person.name}</div>
                                  {person.email !== person.name && <div className="text-small text-dark-secondary break-all">{person.email}</div>}
                                </TableCell>
                                <TableCell>{person.organizationName ?? 'Ingen organisation'}</TableCell>
                                <TableCell><WeekBadges person={person} /></TableCell>
                                <TableCell className="whitespace-nowrap">{counts.approved} av {counts.total}</TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </ProtectedPage>
  );
}
