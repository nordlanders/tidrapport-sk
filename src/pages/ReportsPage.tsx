import { Fragment as FragmentRow, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchReportEntries } from '@/lib/time-entries-service';
import { fetchReportProjects } from '@/lib/report-projects-service';
import { formatNumber } from '@/lib/format-number';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from '@/components/ui/table';
import { ChevronDown, ChevronRight, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { format, parseISO, startOfMonth, endOfMonth, endOfWeek, subWeeks, startOfWeek, addDays, eachDayOfInterval, getISOWeek, getISOWeekYear } from 'date-fns';
import { sv } from 'date-fns/locale';
import { isNonWorkingDay, isDayBeforeHoliday } from '@/lib/swedishHolidays';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { OverviewCharts } from '@/components/reports/OverviewCharts';
import { AbsenceSummaryCard } from '@/components/reports/absence-summary-card';
import { ManagedProjectsCard, ProjectCostCard, ProjectFollowupCard } from '@/components/reports/project-followup';
import { fetchManagedProjects, fetchUserNames } from '@/lib/project-followup-service';

// Förväntad normaltid per dag: 0 h på arbetsfri dag (helg/röd dag/afton),
// 5 h dag före röd dag, annars 8 h.
function expectedHoursForDay(d: Date): number {
  if (isNonWorkingDay(d)) return 0;
  if (isDayBeforeHoliday(d)) return 5;
  return 8;
}

interface Entry {
  id: string; entry_date: string; hours: number; status: string; description: string | null;
  user_id: string; project_id: string | null; activity_id: string | null;
  is_absence: boolean;
  absence_reason: { id: string; name: string } | null;
  activity: { id: string; name: string } | null;
  project: { name: string; customer: { id: string; name: string } | null } | null;
  user: { full_name: string | null; email: string } | null;
}

type Dimension = 'mine' | 'project';
type View = 'overview' | 'week-grid' | 'day-grid' | 'activity-users' | 'export';

export default function ReportsPage() {
  const { user, isAdmin, isLineManager } = useAuth();
  const [params, setParams] = useSearchParams();

  const requestedDim = params.get('dim') as Dimension | null;
  const dimension: Dimension = requestedDim === 'project' ? 'project' : 'mine';

  // Tillgängliga vyer per dimension
  const viewsForDim: View[] = dimension === 'mine'
    ? ['overview', 'week-grid', 'day-grid', 'export']
    : ['overview', 'week-grid', 'day-grid', 'activity-users', 'export'];
  const requestedView = params.get('view') as View | null;
  const view: View = viewsForDim.includes(requestedView as View) ? (requestedView as View) : viewsForDim[0];

  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const loadGeneration = useRef(0);
  const [from, setFrom] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [to, setTo] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
  const [projectFilter, setProjectFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'approved' | 'submitted' | 'draft' | 'all'>('approved');
  const [includeAbsence, setIncludeAbsence] = useState(true);
  // Vald användare för "Min rapport" – default inloggad användare. Endast admin kan välja annan.
  const [userFilter, setUserFilter] = useState<string>('');

  const fullProjectCatalogue = isAdmin || isLineManager;
  const { data: availableProjects = [], isPending: projectsLoading, error: projectsError } = useQuery({
    queryKey: ['report-projects', user?.id, fullProjectCatalogue],
    queryFn: () => fetchReportProjects(user!.id, fullProjectCatalogue),
    enabled: !!user?.id,
  });
  const [availableUsers, setAvailableUsers] = useState<{ id: string; name: string }[]>([]);
  const { data: managedProjects = [] } = useQuery({
    queryKey: ['managed-projects', user?.id],
    queryFn: () => fetchManagedProjects(user!.id),
    enabled: !!user?.id,
  });
  const selectedProject = availableProjects.find((p) => p.id === projectFilter);
  // Whole-project totals are only complete for those who may see everyone's time on the project.
  const canFollowUpSelected = !!selectedProject && (isAdmin || managedProjects.some((p) => p.id === selectedProject.id));
  const summaryUserId = isAdmin && userFilter ? userFilter : user?.id;
  const summaryYear = Number(to.slice(0, 4)) || new Date().getFullYear();

  // Initiera userFilter till inloggad användare så fort vi har user.id
  useEffect(() => {
    if (user?.id && !userFilter) setUserFilter(user.id);
  }, [user?.id, userFilter]);

  // Ladda användarlistan för admin (för val i Min rapport)
  useEffect(() => {
    (async () => {
      if (!isAdmin) { setAvailableUsers([]); return; }
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .order('full_name');
      setAvailableUsers((data ?? []).map((p: { id: string; full_name: string | null; email: string | null }) => ({
        id: p.id,
        name: p.full_name || p.email || p.id,
      })));
    })();
  }, [isAdmin]);

  useEffect(() => { void load(); }, [from, to, dimension, projectFilter, userFilter, user?.id]);

  async function load() {
    // A slower answer for an earlier choice must never replace the current one.
    const generation = ++loadGeneration.current;
    // Projektrapport kräver att ett specifikt projekt valts
    if (dimension === 'project' && !projectFilter) {
      setEntries([]);
      setLoadError(false);
      setLoading(false);
      return;
    }
    if (dimension === 'mine' && !user?.id) {
      setEntries([]);
      setLoadError(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(false);
    let rows: Awaited<ReturnType<typeof fetchReportEntries>>;
    try {
      // Own report: only administrators may choose another person. Project report: everyone's time on the project.
      rows = await fetchReportEntries(from, to, dimension === 'mine'
        ? { userId: isAdmin && userFilter ? userFilter : user!.id }
        : { projectId: projectFilter });
    } catch {
      if (generation !== loadGeneration.current) return;
      setEntries([]);
      setLoadError(true);
      setLoading(false);
      return;
    }
    const userIds = Array.from(new Set(rows.map(r => r.user_id)));
    let profilesById: Record<string, { full_name: string | null; email: string | null }> = {};
    try {
      // Names come from the display lookup so project managers also see who reported the time.
      profilesById = await fetchUserNames(userIds);
    } catch {
      profilesById = {};
    }
    if (generation !== loadGeneration.current) return;
    setEntries(rows.map(r => ({ ...r, user: profilesById[r.user_id] ?? null })) as Entry[]);
    setLoading(false);
  }

  const filtered = useMemo(() => entries.filter(e =>
    (statusFilter === 'all' || e.status === statusFilter) &&
    (includeAbsence || !e.is_absence)
  ), [entries, statusFilter, includeAbsence]);

  // Frånvaroposter med samma statusfilter som de filtrerade raderna men utan att
  // ta hänsyn till includeAbsence – används för att alltid kunna reducera ordinarie arbetstid.
  const absenceEntriesForNormal = useMemo(() => entries.filter(e =>
    e.is_absence && (statusFilter === 'all' || e.status === statusFilter)
  ), [entries, statusFilter]);

  const totalHours = filtered.reduce((s, e) => s + Number(e.hours), 0);

  function setDimension(d: Dimension) {
    setParams({ dim: d, view: d === 'mine' ? 'week-grid' : 'week-grid' });
  }
  function setView(v: View) {
    setParams({ dim: dimension, view: v });
  }

  // ---- Excel-export ----

  function exportExcel() {
    const headers = ['Datum', 'Användare', 'Typ', 'Kund', 'Projekt', 'Aktivitet', 'Frånvaroorsak', 'Timmar', 'Status', 'Beskrivning'];
    const rows = filtered.map(e => [
      e.entry_date,
      e.user?.full_name || e.user?.email || '',
      e.is_absence ? 'Frånvaro' : 'Projekt',
      e.is_absence ? '' : (e.project?.customer?.name || ''),
      e.is_absence ? '' : (e.project?.name || ''),
      e.is_absence ? '' : (e.activity?.name || ''),
      e.is_absence ? (e.absence_reason?.name || '') : '',
      Number(e.hours),
      e.status,
      (e.description || '').replace(/\n/g, ' '),
    ]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Tidrapport');
    XLSX.writeFile(wb, `tidrapport_${dimension}_${from}_${to}.xlsx`);
  }

  function exportExcelWeekGrid() {
    const start = startOfWeek(parseISO(from), { weekStartsOn: 1 });
    const end = endOfWeek(parseISO(to), { weekStartsOn: 1 });
    const weeks: { key: string; label: string }[] = [];
    let cur = start;
    while (cur <= end) {
      const wk = getISOWeek(cur);
      const yr = getISOWeekYear(cur);
      weeks.push({ key: `${yr}-${String(wk).padStart(2, '0')}`, label: `v.${wk}` });
      cur = addDays(cur, 7);
    }
    const rowMap = new Map<string, { label: string; sub: string; cells: Record<string, number>; total: number }>();
    filtered.forEach(e => {
      const r = rowLabel(e as unknown as GridEntry);
      const d = parseISO(e.entry_date);
      const wkKey = `${getISOWeekYear(d)}-${String(getISOWeek(d)).padStart(2, '0')}`;
      const ex = rowMap.get(r.key) ?? { label: r.label, sub: r.sub, cells: {}, total: 0 };
      ex.cells[wkKey] = (ex.cells[wkKey] ?? 0) + Number(e.hours);
      ex.total += Number(e.hours);
      rowMap.set(r.key, ex);
    });
    const headers = ['Projekt / Aktivitet', 'Detaljer', ...weeks.map(w => w.label), 'Totalt'];
    const dataRows: (string | number)[][] = Array.from(rowMap.values())
      .sort((a, b) => a.label.localeCompare(b.label, 'sv'))
      .map(r => [r.label, r.sub, ...weeks.map(w => r.cells[w.key] ?? 0), r.total]);
    const colTotals = weeks.map((_, i) => dataRows.reduce((s, row) => s + (Number(row[2 + i]) || 0), 0));
    const grand = dataRows.reduce((s, row) => s + (Number(row[row.length - 1]) || 0), 0);
    dataRows.push(['Totalt', '', ...colTotals, grand]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Veckotabell');
    XLSX.writeFile(wb, `tidrapport_vecka_${from}_${to}.xlsx`);
  }

  function exportExcelDayGrid() {
    const days = eachDayOfInterval({ start: parseISO(from), end: parseISO(to) });
    const dayKeys = days.map(d => ({ key: format(d, 'yyyy-MM-dd'), label: format(d, 'EEE d/M', { locale: sv }) }));
    const rowMap = new Map<string, { label: string; sub: string; cells: Record<string, number>; total: number }>();
    filtered.forEach(e => {
      const r = rowLabel(e as unknown as GridEntry);
      const ex = rowMap.get(r.key) ?? { label: r.label, sub: r.sub, cells: {}, total: 0 };
      ex.cells[e.entry_date] = (ex.cells[e.entry_date] ?? 0) + Number(e.hours);
      ex.total += Number(e.hours);
      rowMap.set(r.key, ex);
    });
    const headers = ['Projekt / Aktivitet', 'Detaljer', ...dayKeys.map(d => d.label), 'Totalt'];
    const dataRows: (string | number)[][] = Array.from(rowMap.values())
      .sort((a, b) => a.label.localeCompare(b.label, 'sv'))
      .map(r => [r.label, r.sub, ...dayKeys.map(d => r.cells[d.key] ?? 0), r.total]);
    const colTotals = dayKeys.map((_, i) => dataRows.reduce((s, row) => s + (Number(row[2 + i]) || 0), 0));
    const grand = dataRows.reduce((s, row) => s + (Number(row[row.length - 1]) || 0), 0);
    dataRows.push(['Totalt', '', ...colTotals, grand]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Dagtabell');
    XLSX.writeFile(wb, `tidrapport_dag_${from}_${to}.xlsx`);
  }

  function exportExcelActivityUsers() {
    // Aktivitet → användare → timmar (för valt projekt)
    type Row = { activity: string; user: string; hours: number };
    const rows: Row[] = [];
    const map = new Map<string, Row>();
    filtered.forEach(e => {
      if (e.is_absence) return;
      const act = e.activity?.name ?? '(Ingen aktivitet)';
      const usr = e.user?.full_name || e.user?.email || 'Okänd';
      const k = `${act}::${usr}`;
      const ex = map.get(k) ?? { activity: act, user: usr, hours: 0 };
      ex.hours += Number(e.hours);
      map.set(k, ex);
    });
    rows.push(...Array.from(map.values()).sort((a, b) =>
      a.activity.localeCompare(b.activity, 'sv') || a.user.localeCompare(b.user, 'sv')
    ));
    const headers = ['Aktivitet', 'Användare', 'Timmar'];
    const data: (string | number)[][] = rows.map(r => [r.activity, r.user, Number(r.hours.toFixed(2))]);
    const total = rows.reduce((s, r) => s + r.hours, 0);
    data.push(['Totalt', '', Number(total.toFixed(2))]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Aktivitet per användare');
    XLSX.writeFile(wb, `tidrapport_aktivitet_anvandare_${from}_${to}.xlsx`);
  }

  function exportPDF() {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Tidrapport', 14, 18);
    doc.setFontSize(10);
    doc.text(`Period: ${from} – ${to}`, 14, 26);
    doc.text(`Totalt: ${formatNumber(totalHours, 2)} h`, 14, 32);
    autoTable(doc, {
      startY: 38,
      head: [['Datum', 'Användare', 'Kund', 'Projekt', 'Aktivitet', 'Timmar', 'Status']],
      body: filtered.map(e => [
        e.entry_date,
        e.user?.full_name || e.user?.email || '',
        e.project?.customer?.name || '',
        e.project?.name || '',
        e.activity?.name || '',
        formatNumber(Number(e.hours)),
        e.status,
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [40, 60, 110] },
    });
    doc.save(`tidrapport_${from}_${to}.pdf`);
  }

  const dimensionDescription = dimension === 'mine'
    ? 'Visar din egen inrapporterade tid – alla projekt och frånvaro.'
    : 'Välj ett projekt för att se all tid (alla användare och aktiviteter) för det projektet.';

  return (
    <ProtectedPage>
      <div className="space-y-6 fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Rapporter & export</h1>
            <p className="text-muted-foreground mt-1">Analysera registrerad tid och exportera data</p>
          </div>
        </div>

        {/* Dimension tabs */}
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={dimension === 'mine' ? 'secondary' : 'outline'}
            className={dimension === 'mine' ? 'bg-primary/10 text-primary' : ''}
            onClick={() => setDimension('mine')}
          >
            Min rapport
          </Button>
          <Button
            variant={dimension === 'project' ? 'secondary' : 'outline'}
            className={dimension === 'project' ? 'bg-primary/10 text-primary' : ''}
            onClick={() => setDimension('project')}
          >
            Projektrapport
          </Button>
        </div>

        {/* View tabs */}
        <div className="flex gap-2 flex-wrap">
          {viewsForDim.map(v => {
            const labels: Record<View, string> = {
              'overview': 'Översikt',
              'week-grid': 'Veckotabell',
              'day-grid': 'Dagtabell',
              'activity-users': 'Per aktivitet & användare',
              'export': 'Export',
            };
            return (
              <Button key={v} variant={view === v ? 'secondary' : 'outline'}
                className={view === v ? 'bg-primary/10 text-primary' : ''}
                onClick={() => setView(v)}>
                {labels[v]}
              </Button>
            );
          })}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Filter</CardTitle>
            <CardDescription>{dimensionDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="space-y-1">
                <Label>Från</Label>
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Till</Label>
                <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as 'approved' | 'submitted' | 'draft' | 'all')}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="approved">Godkända</SelectItem>
                    <SelectItem value="submitted">Inskickade</SelectItem>
                    <SelectItem value="draft">Inmatade (ej inskickade)</SelectItem>
                    <SelectItem value="all">Alla statusar</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {dimension === 'project' && (
                <div className="space-y-1">
                  <Label>Projekt <span className="text-destructive">*</span></Label>
                  <Select value={projectFilter} onValueChange={setProjectFilter} disabled={projectsLoading || !!projectsError}>
                    <SelectTrigger><SelectValue placeholder="Välj projekt …" /></SelectTrigger>
                    <SelectContent>
                      {availableProjects.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}{p.customer_name ? ` (${p.customer_name})` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-1">
                <Label>Frånvaro</Label>
                <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-input bg-background">
                  <input
                    id="includeAbsence"
                    type="checkbox"
                    checked={includeAbsence}
                    onChange={(e) => setIncludeAbsence(e.target.checked)}
                    className="h-4 w-4"
                    disabled={dimension === 'project'}
                  />
                  <label htmlFor="includeAbsence" className="text-sm cursor-pointer">
                    Visa registrerad frånvaro
                  </label>
                </div>
                {dimension === 'project' && (
                  <p className="text-xs text-muted-foreground">Frånvaro ingår inte i projektrapporten.</p>
                )}
              </div>
              {dimension === 'mine' && isAdmin && (
                <div className="space-y-1">
                  <Label>Användare</Label>
                  <Select value={userFilter || user!.id} onValueChange={setUserFilter}>
                    <SelectTrigger><SelectValue placeholder="Välj användare …" /></SelectTrigger>
                    <SelectContent>
                      {availableUsers.map(u => (
                        <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            {dimension === 'project' && !projectFilter && (
              <p className="text-sm text-muted-foreground mt-3">
                {projectsLoading
                  ? 'Hämtar projekt …'
                  : projectsError
                  ? 'Projektlistan kunde inte hämtas. Försök igen genom att ladda om sidan.'
                  : availableProjects.length === 0
                  ? 'Du har inte rättighet att se något projekt. Kontakta administratör för att läggas till som medlem eller projektledare.'
                  : 'Välj ett projekt för att visa rapporten.'}
              </p>
            )}
          </CardContent>
        </Card>

        {dimension === 'project' && (
          <ManagedProjectsCard projects={managedProjects} selectedId={projectFilter} onSelect={setProjectFilter} />
        )}
        {dimension === 'project' && canFollowUpSelected && selectedProject && (
          <ProjectFollowupCard projectId={selectedProject.id} projectName={selectedProject.name} budgetHours={selectedProject.budget_hours} />
        )}
        {dimension === 'project' && canFollowUpSelected && selectedProject && (
          <ProjectCostCard projectId={selectedProject.id} from={from} to={to} status={statusFilter} />
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : loadError ? (
          <Card role="alert">
            <CardContent className="flex flex-col items-start gap-3 pt-6">
              <p>Tiden kunde inte hämtas, så rapporten visas inte. Försök igen.</p>
              <Button variant="outline" onClick={() => void load()}>Försök igen</Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="stat-card">
                <p className="text-sm text-muted-foreground">Totala timmar</p>
                <p className="text-3xl font-bold mono mt-1">{formatNumber(totalHours, 2)}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  varav {formatNumber(filtered
                    .filter(e => e.is_absence)
                    .reduce((s, e) => s + Number(e.hours), 0))} timmar är frånvaro
                </p>
              </div>
              <div className="stat-card">
                <p className="text-sm text-muted-foreground">Antal poster</p>
                <p className="text-3xl font-bold mono mt-1">{filtered.length}</p>
              </div>
              <div className="stat-card">
                <p className="text-sm text-muted-foreground">Snitt per dag</p>
                <p className="text-3xl font-bold mono mt-1">
                  {(() => {
                    // Antal arbetsdagar i intervallet: mån–fre, exklusive svenska
                    // röda dagar, arbetsbefriade aftnar och dagar där användaren
                    // har registrerat semester.
                    const vacationDates = new Set(
                      entries
                        .filter(e => e.is_absence && (e.absence_reason?.name ?? '').toLowerCase().startsWith('semester'))
                        .map(e => e.entry_date)
                    );
                    const days = eachDayOfInterval({ start: parseISO(from), end: parseISO(to) });
                    const workDays = days.filter(d => {
                      const dow = d.getDay();
                      if (dow === 0 || dow === 6) return false;
                      if (isNonWorkingDay(d)) return false;
                      return !vacationDates.has(format(d, 'yyyy-MM-dd'));
                    }).length;
                    return formatNumber(workDays > 0 ? totalHours / workDays : 0);
                  })()}
                </p>
              </div>
            </div>

            {view === 'overview' && (
              <OverviewCharts
                dimension={dimension}
                entries={filtered}
                absenceEntries={absenceEntriesForNormal}
                from={from}
                to={to}
              />
            )}
            {view === 'overview' && dimension === 'mine' && summaryUserId && (
              <AbsenceSummaryCard userId={summaryUserId} year={summaryYear} />
            )}
            {view === 'week-grid' && (
              <>
                <WeekGrid entries={filtered} absenceEntries={absenceEntriesForNormal} from={from} to={to} />
                <div className="flex justify-end">
                  <Button onClick={exportExcelWeekGrid} variant="outline" className="gap-2">
                    <FileSpreadsheet className="h-4 w-4" /> Exportera veckotabell till Excel
                  </Button>
                </div>
              </>
            )}
            {view === 'day-grid' && (
              <>
                <DayGrid entries={filtered} absenceEntries={absenceEntriesForNormal} from={from} to={to} />
                <div className="flex justify-end">
                  <Button onClick={exportExcelDayGrid} variant="outline" className="gap-2">
                    <FileSpreadsheet className="h-4 w-4" /> Exportera dagtabell till Excel
                  </Button>
                </div>
              </>
            )}
            {view === 'activity-users' && dimension === 'project' && (
              <>
                <ActivityUsersTable entries={filtered} />
                <div className="flex justify-end">
                  <Button onClick={exportExcelActivityUsers} variant="outline" className="gap-2">
                    <FileSpreadsheet className="h-4 w-4" /> Exportera till Excel
                  </Button>
                </div>
              </>
            )}

            {view === 'export' && (
              <Card>
                <CardHeader>
                  <CardTitle>Exportera data</CardTitle>
                  <CardDescription>Ladda ner det filtrerade urvalet</CardDescription>
                </CardHeader>
                <CardContent className="flex gap-3 flex-wrap">
                  <Button onClick={exportExcel} className="gap-2">
                    <FileSpreadsheet className="h-4 w-4" /> Excel (rader)
                  </Button>
                  <Button onClick={exportExcelWeekGrid} variant="outline" className="gap-2">
                    <FileSpreadsheet className="h-4 w-4" /> Excel (veckotabell)
                  </Button>
                  <Button onClick={exportExcelDayGrid} variant="outline" className="gap-2">
                    <FileSpreadsheet className="h-4 w-4" /> Excel (dagtabell)
                  </Button>
                  {dimension === 'project' && (
                    <Button onClick={exportExcelActivityUsers} variant="outline" className="gap-2">
                      <FileSpreadsheet className="h-4 w-4" /> Excel (aktivitet/användare)
                    </Button>
                  )}
                  <Button onClick={exportPDF} variant="outline" className="gap-2">
                    <FileText className="h-4 w-4" /> PDF
                  </Button>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </ProtectedPage>
  );
}

interface GridEntry {
  entry_date: string;
  hours: number;
  is_absence: boolean;
  project: { name: string; customer: { id: string; name: string } | null } | null;
  activity: { id: string; name: string } | null;
  absence_reason: { id: string; name: string } | null;
}

function rowLabel(e: GridEntry): { key: string; label: string; sub: string } {
  if (e.is_absence) {
    const name = e.absence_reason?.name ?? 'Frånvaro';
    return { key: `abs::${e.absence_reason?.id ?? 'none'}`, label: name, sub: 'Frånvaro' };
  }
  const proj = e.project?.name ?? 'Okänt projekt';
  const cust = e.project?.customer?.name ?? '';
  const act = e.activity?.name ?? '';
  return {
    key: `${proj}::${act}`,
    label: proj,
    sub: [cust, act].filter(Boolean).join(' • '),
  };
}

function WeekGrid({ entries, absenceEntries, from, to }: { entries: GridEntry[]; absenceEntries: GridEntry[]; from: string; to: string }) {
  const data = useMemo(() => {
    const start = startOfWeek(parseISO(from), { weekStartsOn: 1 });
    const end = endOfWeek(parseISO(to), { weekStartsOn: 1 });
    const weeks: { key: string; label: string; start: Date }[] = [];
    let cur = start;
    while (cur <= end) {
      const wk = getISOWeek(cur);
      const yr = getISOWeekYear(cur);
      weeks.push({ key: `${yr}-${String(wk).padStart(2, '0')}`, label: `v.${wk}`, start: cur });
      cur = addDays(cur, 7);
    }
    const rowMap = new Map<string, { label: string; sub: string; cells: Record<string, number>; total: number }>();
    entries.forEach(e => {
      const r = rowLabel(e);
      const d = parseISO(e.entry_date);
      const wk = getISOWeek(d);
      const yr = getISOWeekYear(d);
      const wkKey = `${yr}-${String(wk).padStart(2, '0')}`;
      const existing = rowMap.get(r.key) ?? { label: r.label, sub: r.sub, cells: {}, total: 0 };
      existing.cells[wkKey] = (existing.cells[wkKey] ?? 0) + Number(e.hours);
      existing.total += Number(e.hours);
      rowMap.set(r.key, existing);
    });
    const rows = Array.from(rowMap.values()).sort((a, b) => a.label.localeCompare(b.label, 'sv'));
    const colTotals: Record<string, number> = {};
    weeks.forEach(w => { colTotals[w.key] = rows.reduce((s, r) => s + (r.cells[w.key] ?? 0), 0); });
    const grandTotal = rows.reduce((s, r) => s + r.total, 0);
    // Normaltid per vecka: summa av expectedHoursForDay för varje dag mån–sön i veckan,
    // reducerad med registrerad frånvaro per dag (kappad till dagens förväntade timmar).
    const absencePerDay: Record<string, number> = {};
    absenceEntries.forEach(e => {
      if (e.is_absence) {
        absencePerDay[e.entry_date] = (absencePerDay[e.entry_date] ?? 0) + Number(e.hours);
      }
    });
    const normalPerWeek: Record<string, number> = {};
    const normalInclPerWeek: Record<string, number> = {};
    weeks.forEach(w => {
      const wkDays = eachDayOfInterval({ start: w.start, end: addDays(w.start, 6) });
      normalPerWeek[w.key] = wkDays.reduce((s, d) => {
        const exp = expectedHoursForDay(d);
        const abs = absencePerDay[format(d, 'yyyy-MM-dd')] ?? 0;
        return s + Math.max(0, exp - abs);
      }, 0);
      normalInclPerWeek[w.key] = wkDays.reduce((s, d) => s + expectedHoursForDay(d), 0);
    });
    const normalTotal = Object.values(normalPerWeek).reduce((s, n) => s + n, 0);
    const normalInclTotal = Object.values(normalInclPerWeek).reduce((s, n) => s + n, 0);
    return { weeks, rows, colTotals, grandTotal, normalPerWeek, normalTotal, normalInclPerWeek, normalInclTotal };
  }, [entries, absenceEntries, from, to]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Veckotabell</CardTitle>
        <CardDescription>Timmar per projekt/aktivitet, summerade per vecka</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[220px]">Projekt / Aktivitet</TableHead>
                {data.weeks.map(w => (
                  <TableHead key={w.key} className="text-right whitespace-nowrap">{w.label}</TableHead>
                ))}
                <TableHead className="text-right">Totalt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.length === 0 ? (
                <TableRow><TableCell colSpan={data.weeks.length + 2} className="text-center text-muted-foreground py-8">Inga data</TableCell></TableRow>
              ) : data.rows.map((r, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <div className="font-medium">{r.label}</div>
                    {r.sub && <div className="text-xs text-muted-foreground">{r.sub}</div>}
                  </TableCell>
                  {data.weeks.map(w => (
                    <TableCell key={w.key} className="text-right mono">
                      {r.cells[w.key] ? formatNumber(r.cells[w.key], 2) : '–'}
                    </TableCell>
                  ))}
                  <TableCell className="text-right mono font-semibold">{formatNumber(r.total, 2)}</TableCell>
                </TableRow>
              ))}
              {data.rows.length > 0 && (
                <>
                  <TableRow className="bg-muted/40 font-semibold">
                    <TableCell>Totalt</TableCell>
                    {data.weeks.map(w => (
                      <TableCell key={w.key} className="text-right mono">{formatNumber(data.colTotals[w.key], 2)}</TableCell>
                    ))}
                    <TableCell className="text-right mono">{formatNumber(data.grandTotal, 2)}</TableCell>
                  </TableRow>
                  <TableRow className="bg-muted/20 text-muted-foreground text-xs">
                    <TableCell>Ordinarie arbetstid obeaktad ev frånvaro</TableCell>
                    {data.weeks.map(w => (
                      <TableCell key={w.key} className="text-right mono">{formatNumber(data.normalInclPerWeek[w.key], 2)}</TableCell>
                    ))}
                    <TableCell className="text-right mono">{formatNumber(data.normalInclTotal, 2)}</TableCell>
                  </TableRow>
                  <TableRow className="bg-muted/20 text-muted-foreground text-xs">
                    <TableCell>Ordinarie arbetstid nedsatt med registrerad frånvaro</TableCell>
                    {data.weeks.map(w => (
                      <TableCell key={w.key} className="text-right mono">{formatNumber(data.normalPerWeek[w.key], 2)}</TableCell>
                    ))}
                    <TableCell className="text-right mono">{formatNumber(data.normalTotal, 2)}</TableCell>
                  </TableRow>
                </>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function DayGrid({ entries, absenceEntries, from, to }: { entries: GridEntry[]; absenceEntries: GridEntry[]; from: string; to: string }) {
  const data = useMemo(() => {
    const days = eachDayOfInterval({ start: parseISO(from), end: parseISO(to) });
    const dayKeys = days.map(d => ({ key: format(d, 'yyyy-MM-dd'), label: format(d, 'EEE d/M', { locale: sv }) }));
    const rowMap = new Map<string, { label: string; sub: string; cells: Record<string, number>; total: number }>();
    entries.forEach(e => {
      const r = rowLabel(e);
      const existing = rowMap.get(r.key) ?? { label: r.label, sub: r.sub, cells: {}, total: 0 };
      existing.cells[e.entry_date] = (existing.cells[e.entry_date] ?? 0) + Number(e.hours);
      existing.total += Number(e.hours);
      rowMap.set(r.key, existing);
    });
    const rows = Array.from(rowMap.values()).sort((a, b) => a.label.localeCompare(b.label, 'sv'));
    const colTotals: Record<string, number> = {};
    dayKeys.forEach(d => { colTotals[d.key] = rows.reduce((s, r) => s + (r.cells[d.key] ?? 0), 0); });
    const grandTotal = rows.reduce((s, r) => s + r.total, 0);
    const absencePerDay: Record<string, number> = {};
    absenceEntries.forEach(e => {
      if (e.is_absence) {
        absencePerDay[e.entry_date] = (absencePerDay[e.entry_date] ?? 0) + Number(e.hours);
      }
    });
    const normalPerDay: Record<string, number> = {};
    const normalInclPerDay: Record<string, number> = {};
    days.forEach(d => {
      const k = format(d, 'yyyy-MM-dd');
      const exp = expectedHoursForDay(d);
      const abs = absencePerDay[k] ?? 0;
      normalPerDay[k] = Math.max(0, exp - abs);
      normalInclPerDay[k] = exp;
    });
    const normalTotal = Object.values(normalPerDay).reduce((s, n) => s + n, 0);
    const normalInclTotal = Object.values(normalInclPerDay).reduce((s, n) => s + n, 0);
    return { dayKeys, rows, colTotals, grandTotal, normalPerDay, normalTotal, normalInclPerDay, normalInclTotal };
  }, [entries, absenceEntries, from, to]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dagtabell</CardTitle>
        <CardDescription>Timmar per projekt/aktivitet, per dag</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[220px] sticky left-0 bg-background z-10">Projekt / Aktivitet</TableHead>
                {data.dayKeys.map(d => (
                  <TableHead key={d.key} className="text-right whitespace-nowrap">{d.label}</TableHead>
                ))}
                <TableHead className="text-right">Totalt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.length === 0 ? (
                <TableRow><TableCell colSpan={data.dayKeys.length + 2} className="text-center text-muted-foreground py-8">Inga data</TableCell></TableRow>
              ) : data.rows.map((r, i) => (
                <TableRow key={i}>
                  <TableCell className="sticky left-0 bg-background z-10">
                    <div className="font-medium">{r.label}</div>
                    {r.sub && <div className="text-xs text-muted-foreground">{r.sub}</div>}
                  </TableCell>
                  {data.dayKeys.map(d => (
                    <TableCell key={d.key} className="text-right mono">
                      {r.cells[d.key] ? formatNumber(r.cells[d.key], 2) : '–'}
                    </TableCell>
                  ))}
                  <TableCell className="text-right mono font-semibold">{formatNumber(r.total, 2)}</TableCell>
                </TableRow>
              ))}
              {data.rows.length > 0 && (
                <>
                  <TableRow className="bg-muted/40 font-semibold">
                    <TableCell className="sticky left-0 bg-muted z-10">Totalt</TableCell>
                    {data.dayKeys.map(d => (
                      <TableCell key={d.key} className="text-right mono">{formatNumber(data.colTotals[d.key], 2)}</TableCell>
                    ))}
                    <TableCell className="text-right mono">{formatNumber(data.grandTotal, 2)}</TableCell>
                  </TableRow>
                  <TableRow className="bg-muted/20 text-muted-foreground text-xs">
                    <TableCell className="sticky left-0 bg-background z-10">Ordinarie arbetstid obeaktad ev frånvaro</TableCell>
                    {data.dayKeys.map(d => (
                      <TableCell key={d.key} className="text-right mono">{formatNumber(data.normalInclPerDay[d.key], 2)}</TableCell>
                    ))}
                    <TableCell className="text-right mono">{formatNumber(data.normalInclTotal, 2)}</TableCell>
                  </TableRow>
                  <TableRow className="bg-muted/20 text-muted-foreground text-xs">
                    <TableCell className="sticky left-0 bg-background z-10">Ordinarie arbetstid nedsatt med registrerad frånvaro</TableCell>
                    {data.dayKeys.map(d => (
                      <TableCell key={d.key} className="text-right mono">{formatNumber(data.normalPerDay[d.key], 2)}</TableCell>
                    ))}
                    <TableCell className="text-right mono">{formatNumber(data.normalTotal, 2)}</TableCell>
                  </TableRow>
                </>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function ActivityUsersTable({ entries }: { entries: Entry[] }) {
  const groups = useMemo(() => {
    type UserRow = { userId: string; name: string; hours: number };
    type ActivityGroup = { activityId: string; name: string; total: number; users: UserRow[] };
    const map = new Map<string, ActivityGroup>();
    entries.forEach(e => {
      if (e.is_absence) return;
      const aId = e.activity?.id ?? 'none';
      const aName = e.activity?.name ?? '(Ingen aktivitet)';
      const g = map.get(aId) ?? { activityId: aId, name: aName, total: 0, users: [] };
      const uIdx = g.users.findIndex(u => u.userId === e.user_id);
      const uName = e.user?.full_name || e.user?.email || 'Okänd';
      if (uIdx === -1) g.users.push({ userId: e.user_id, name: uName, hours: Number(e.hours) });
      else g.users[uIdx].hours += Number(e.hours);
      g.total += Number(e.hours);
      map.set(aId, g);
    });
    const result = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
    result.forEach(g => g.users.sort((a, b) => b.hours - a.hours));
    return result;
  }, [entries]);

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const grand = groups.reduce((s, g) => s + g.total, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Per aktivitet & användare</CardTitle>
        <CardDescription>Klicka på en aktivitet för att se timmar per användare</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Aktivitet / Användare</TableHead>
              <TableHead className="text-right">Timmar</TableHead>
              <TableHead className="text-right">Andel</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.length === 0 ? (
              <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground py-8">Inga data</TableCell></TableRow>
            ) : groups.map(g => (
              <FragmentRow key={g.activityId}>
                <TableRow className="cursor-pointer hover:bg-muted/40" onClick={() => toggle(g.activityId)}>
                  <TableCell>
                    <div className="flex items-center gap-2 font-medium">
                      {expanded.has(g.activityId)
                        ? <ChevronDown className="h-4 w-4" />
                        : <ChevronRight className="h-4 w-4" />}
                      {g.name}
                      <span className="text-xs text-muted-foreground ml-1">({g.users.length} användare)</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right mono font-semibold">{formatNumber(g.total, 2)}</TableCell>
                  <TableCell className="text-right mono">{formatNumber(grand ? (g.total / grand) * 100 : 0, 1)} %</TableCell>
                </TableRow>
                {expanded.has(g.activityId) && g.users.map(u => (
                  <TableRow key={`${g.activityId}-${u.userId}`} className="bg-muted/20">
                    <TableCell className="pl-10 text-sm">{u.name}</TableCell>
                    <TableCell className="text-right mono">{formatNumber(u.hours, 2)}</TableCell>
                    <TableCell className="text-right mono text-muted-foreground">
                      {formatNumber(g.total ? (u.hours / g.total) * 100 : 0, 1)} %
                    </TableCell>
                  </TableRow>
                ))}
              </FragmentRow>
            ))}
            {groups.length > 0 && (
              <TableRow className="bg-muted/40 font-semibold">
                <TableCell>Totalt</TableCell>
                <TableCell className="text-right mono">{formatNumber(grand, 2)}</TableCell>
                <TableCell className="text-right mono">100.0%</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
