import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
import { BarChart3, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LabelList
} from 'recharts';
import { format, parseISO, startOfMonth, endOfMonth, endOfWeek, subWeeks, startOfWeek, addDays, eachDayOfInterval, getISOWeek, getISOWeekYear } from 'date-fns';
import { sv } from 'date-fns/locale';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

interface Entry {
  id: string; entry_date: string; hours: number; status: string; description: string | null;
  user_id: string; project_id: string | null; activity_id: string | null;
  is_absence: boolean;
  absence_reason: { id: string; name: string } | null;
  activity: { id: string; name: string } | null;
  project: { name: string; customer: { id: string; name: string } | null } | null;
  user: { full_name: string | null; email: string } | null;
}

const VIEWS = ['overview', 'project', 'customer', 'user', 'week-grid', 'day-grid', 'export'] as const;

export default function ReportsPage() {
  const { user, isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const allowedViews = isAdmin
    ? VIEWS
    : (['week-grid', 'day-grid', 'export'] as const);
  const requestedView = params.get('view') as typeof VIEWS[number] | null;
  const view = (allowedViews.includes(requestedView as never) ? requestedView : allowedViews[0]) as typeof VIEWS[number];

  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  // Default tom-datum: sista dagen (söndag) i föregående kalendervecka
  const [to, setTo] = useState(
    format(endOfWeek(subWeeks(new Date(), 1), { weekStartsOn: 1 }), 'yyyy-MM-dd')
  );
  const [projectFilter, setProjectFilter] = useState<string>(isAdmin ? 'all' : '');
  const [customerFilter, setCustomerFilter] = useState('all');
  const [userFilter, setUserFilter] = useState('all');
  // Status att visa: 'approved' (default), 'submitted', 'draft' eller 'all'
  const [statusFilter, setStatusFilter] = useState<'approved' | 'submitted' | 'draft' | 'all'>('approved');
  const [includeAbsence, setIncludeAbsence] = useState(false);

  // För vanliga användare: projektlista att välja från
  const [availableProjects, setAvailableProjects] = useState<{ id: string; name: string; customer_name: string | null }[]>([]);

  useEffect(() => {
    if (isAdmin) return;
    (async () => {
      const { data } = await supabase
        .from('projects')
        .select('id, name, active, customer:customers(name)')
        .eq('active', true)
        .order('name');
      setAvailableProjects((data ?? []).map((p: any) => ({
        id: p.id, name: p.name, customer_name: p.customer?.name ?? null,
      })));
    })();
  }, [isAdmin]);

  useEffect(() => { load(); }, [from, to, isAdmin, projectFilter, user?.id]);

  async function load() {
    // Vanlig användare måste välja projekt först
    if (!isAdmin && !projectFilter) {
      setEntries([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    let query = supabase.from('time_entries')
      .select('id, entry_date, hours, status, description, user_id, project_id, activity_id, is_absence, absence_reason:absence_reasons(id, name), activity:activities(id, name), project:projects(name, customer:customers(id, name))')
      .gte('entry_date', from).lte('entry_date', to)
      .order('entry_date');
    if (!isAdmin && user?.id) {
      query = query.eq('user_id', user.id).eq('project_id', projectFilter);
    }
    const { data: rows, error } = await query;
    if (error) {
      console.error('Failed to load report entries', error);
      setEntries([]);
      setLoading(false);
      return;
    }
    const userIds = Array.from(new Set((rows ?? []).map((r: any) => r.user_id).filter(Boolean)));
    let profilesById: Record<string, { full_name: string | null; email: string | null }> = {};
    if (userIds.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', userIds);
      profilesById = Object.fromEntries((profs ?? []).map((p: any) => [p.id, { full_name: p.full_name, email: p.email }]));
    }
    const enriched = (rows ?? []).map((r: any) => ({ ...r, user: profilesById[r.user_id] ?? null }));
    setEntries(enriched as any);
    setLoading(false);
  }

  const filtered = useMemo(() => entries.filter(e =>
    (isAdmin ? (projectFilter === 'all' || e.project_id === projectFilter) : true) &&
    (isAdmin ? (customerFilter === 'all' || e.project?.customer?.id === customerFilter) : true) &&
    (isAdmin ? (userFilter === 'all' || e.user_id === userFilter) : true) &&
    (statusFilter === 'all' || e.status === statusFilter) &&
    (includeAbsence || !e.is_absence)
  ), [entries, projectFilter, customerFilter, userFilter, statusFilter, includeAbsence, isAdmin]);

  const projects = useMemo(() => {
    const map = new Map<string, string>();
    entries.forEach(e => e.project && map.set(e.project_id, e.project.name));
    return Array.from(map.entries());
  }, [entries]);

  const customers = useMemo(() => {
    const map = new Map<string, string>();
    entries.forEach(e => e.project?.customer && map.set(e.project.customer.id, e.project.customer.name));
    return Array.from(map.entries());
  }, [entries]);

  const usersList = useMemo(() => {
    const map = new Map<string, string>();
    entries.forEach(e => map.set(e.user_id, e.user?.full_name || e.user?.email || e.user_id));
    return Array.from(map.entries());
  }, [entries]);

  const totalHours = filtered.reduce((s, e) => s + Number(e.hours), 0);

  // chart data – per week
  const byWeek = useMemo(() => {
    const map = new Map<string, number>();
    filtered.forEach(e => {
      const k = format(parseISO(e.entry_date), 'yyyy-ww', { locale: sv });
      map.set(k, (map.get(k) ?? 0) + Number(e.hours));
    });
    return Array.from(map.entries()).sort().map(([k, h]) => ({ name: 'v.' + k.split('-')[1], hours: Math.round(h * 100) / 100 }));
  }, [filtered]);

  const groupedByProject = useMemo(() => {
    const map = new Map<string, { name: string; hours: number }>();
    filtered.forEach(e => {
      const id = e.project_id;
      const name = e.project?.name ?? 'Okänt';
      const cur = map.get(id) ?? { name, hours: 0 };
      cur.hours += Number(e.hours);
      map.set(id, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.hours - a.hours);
  }, [filtered]);

  const groupedByCustomer = useMemo(() => {
    const map = new Map<string, { name: string; hours: number }>();
    filtered.forEach(e => {
      const id = e.project?.customer?.id ?? 'none';
      const name = e.project?.customer?.name ?? 'Ingen kund';
      const cur = map.get(id) ?? { name, hours: 0 };
      cur.hours += Number(e.hours);
      map.set(id, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.hours - a.hours);
  }, [filtered]);

  const groupedByUser = useMemo(() => {
    const map = new Map<string, { name: string; hours: number }>();
    filtered.forEach(e => {
      const id = e.user_id;
      const name = e.user?.full_name || e.user?.email || 'Okänd';
      const cur = map.get(id) ?? { name, hours: 0 };
      cur.hours += Number(e.hours);
      map.set(id, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.hours - a.hours);
  }, [filtered]);

  function exportCSV() {
    // Endast projektrelaterad tid (frånvaro exkluderas)
    const projectRows = filtered.filter(e => !e.is_absence);
    const headers = ['Datum', 'Användare', 'Kund', 'Projekt', 'Timmar', 'Status', 'Beskrivning'];
    const rows = projectRows.map(e => [
      e.entry_date,
      e.user?.full_name || e.user?.email || '',
      e.project?.customer?.name || '',
      e.project?.name || '',
      Number(e.hours).toFixed(2),
      e.status,
      (e.description || '').replace(/\n/g, ' '),
    ]);
    downloadCSV([headers, ...rows], `tidrapport_${from}_${to}.csv`);
  }

  function exportCSVWithAbsence() {
    const headers = ['Datum', 'Användare', 'Typ', 'Kund', 'Projekt', 'Frånvaroorsak', 'Timmar', 'Status', 'Beskrivning'];
    const rows = filtered.map(e => [
      e.entry_date,
      e.user?.full_name || e.user?.email || '',
      e.is_absence ? 'Frånvaro' : 'Projekt',
      e.is_absence ? '' : (e.project?.customer?.name || ''),
      e.is_absence ? '' : (e.project?.name || ''),
      e.is_absence ? (e.absence_reason?.name || '') : '',
      Number(e.hours).toFixed(2),
      e.status,
      (e.description || '').replace(/\n/g, ' '),
    ]);
    downloadCSV([headers, ...rows], `tidrapport_inkl_franvaro_${from}_${to}.csv`);
  }

  function downloadCSV(rows: (string | number)[][], filename: string) {
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    a.click(); URL.revokeObjectURL(url);
  }

  function exportPDF() {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Tidrapport', 14, 18);
    doc.setFontSize(10);
    doc.text(`Period: ${from} – ${to}`, 14, 26);
    doc.text(`Totalt: ${totalHours.toFixed(2)} h`, 14, 32);
    autoTable(doc, {
      startY: 38,
      head: [['Datum', 'Användare', 'Kund', 'Projekt', 'Timmar', 'Status']],
      body: filtered.map(e => [
        e.entry_date,
        e.user?.full_name || e.user?.email || '',
        e.project?.customer?.name || '',
        e.project?.name || '',
        Number(e.hours).toFixed(2),
        e.status,
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [40, 60, 110] },
    });
    doc.save(`tidrapport_${from}_${to}.pdf`);
  }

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
    XLSX.writeFile(wb, `tidrapport_${from}_${to}.xlsx`);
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

  function setView(v: string) { setParams({ view: v }); }

  return (
    <ProtectedPage>
      <div className="space-y-6 fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Rapporter & export</h1>
            <p className="text-muted-foreground mt-1">Analysera registrerad tid och exportera data</p>
          </div>
        </div>

        {/* View tabs */}
        <div className="flex gap-2 flex-wrap">
          {[
            { v: 'overview', label: 'Översikt', adminOnly: true },
            { v: 'week-grid', label: 'Veckotabell', adminOnly: false },
            { v: 'day-grid', label: 'Dagtabell', adminOnly: false },
            { v: 'project', label: 'Per projekt', adminOnly: true },
            { v: 'customer', label: 'Per kund', adminOnly: true },
            { v: 'user', label: 'Per användare', adminOnly: true },
            { v: 'export', label: 'Export', adminOnly: false },
          ].filter(t => isAdmin || !t.adminOnly).map(t => (
            <Button key={t.v} variant={view === t.v ? 'secondary' : 'outline'}
              className={view === t.v ? 'bg-primary/10 text-primary' : ''}
              onClick={() => setView(t.v)}>
              {t.label}
            </Button>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Filter</CardTitle>
            <CardDescription>
              {isAdmin
                ? 'Begränsa data till specifik period, projekt, kund eller användare'
                : 'Välj projekt och period. Alla aktiviteter för projektet ingår och rapporten visar endast din tid.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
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
                <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="approved">Godkända</SelectItem>
                    <SelectItem value="submitted">Inskickade</SelectItem>
                    <SelectItem value="draft">Inmatade (ej inskickade)</SelectItem>
                    <SelectItem value="all">Alla statusar</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Projekt {!isAdmin && <span className="text-destructive">*</span>}</Label>
                {isAdmin ? (
                  <Select value={projectFilter} onValueChange={setProjectFilter}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Alla projekt</SelectItem>
                      {projects.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <Select value={projectFilter} onValueChange={setProjectFilter}>
                    <SelectTrigger><SelectValue placeholder="Välj projekt …" /></SelectTrigger>
                    <SelectContent>
                      {availableProjects.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}{p.customer_name ? ` (${p.customer_name})` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              {isAdmin && (
                <div className="space-y-1">
                  <Label>Kund</Label>
                  <Select value={customerFilter} onValueChange={setCustomerFilter}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Alla kunder</SelectItem>
                      {customers.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {isAdmin && (
                <div className="space-y-1">
                  <Label>Användare</Label>
                  <Select value={userFilter} onValueChange={setUserFilter}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Alla användare</SelectItem>
                      {usersList.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-1 flex flex-col">
                <Label>Frånvaro</Label>
                <div className="flex items-center gap-2 h-10 px-3 rounded-md border">
                  <input
                    id="includeAbsence"
                    type="checkbox"
                    checked={includeAbsence}
                    onChange={(e) => setIncludeAbsence(e.target.checked)}
                    className="h-4 w-4"
                  />
                  <label htmlFor="includeAbsence" className="text-sm cursor-pointer">Inkludera frånvaro</label>
                </div>
              </div>
            </div>
            {!isAdmin && !projectFilter && (
              <p className="text-sm text-muted-foreground mt-3">Välj ett projekt för att visa rapporten.</p>
            )}
          </CardContent>
        </Card>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="stat-card">
                <p className="text-sm text-muted-foreground">Totala timmar</p>
                <p className="text-3xl font-bold mono mt-1">{totalHours.toFixed(2)}</p>
              </div>
              <div className="stat-card">
                <p className="text-sm text-muted-foreground">Antal poster</p>
                <p className="text-3xl font-bold mono mt-1">{filtered.length}</p>
              </div>
              <div className="stat-card">
                <p className="text-sm text-muted-foreground">Snitt per dag</p>
                <p className="text-3xl font-bold mono mt-1">
                  {byWeek.length ? (totalHours / Math.max(1, new Set(filtered.map(e => e.entry_date)).size)).toFixed(2) : '0.00'}
                </p>
              </div>
            </div>

            {view === 'overview' && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-primary" /> Timmar per vecka
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={byWeek}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="hours" name="Timmar" fill="hsl(var(--primary))">
                          <LabelList
                            dataKey="hours"
                            position="top"
                            className="fill-foreground text-xs font-medium"
                            formatter={(v: number) => v.toFixed(1)}
                          />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}

            {view === 'project' && (
              <GroupedTable title="Per projekt" rows={groupedByProject} />
            )}
            {view === 'customer' && (
              <GroupedTable title="Per kund" rows={groupedByCustomer} />
            )}
            {view === 'user' && (
              <GroupedTable title="Per användare" rows={groupedByUser} />
            )}
            {view === 'week-grid' && (
              <>
                <WeekGrid entries={filtered} from={from} to={to} />
                <div className="flex justify-end">
                  <Button onClick={exportExcelWeekGrid} variant="outline" className="gap-2">
                    <FileSpreadsheet className="h-4 w-4" /> Exportera veckotabell till Excel
                  </Button>
                </div>
              </>
            )}
            {view === 'day-grid' && (
              <>
                <DayGrid entries={filtered} from={from} to={to} />
                <div className="flex justify-end">
                  <Button onClick={exportExcelDayGrid} variant="outline" className="gap-2">
                    <FileSpreadsheet className="h-4 w-4" /> Exportera dagtabell till Excel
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
                  <Button onClick={exportCSV} variant="outline" className="gap-2">
                    <FileSpreadsheet className="h-4 w-4" /> CSV (endast projekt)
                  </Button>
                  <Button onClick={exportCSVWithAbsence} variant="outline" className="gap-2">
                    <FileSpreadsheet className="h-4 w-4" /> CSV (inkl. frånvaro)
                  </Button>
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

function GroupedTable({ title, rows }: { title: string; rows: { name: string; hours: number }[] }) {
  const total = rows.reduce((s, r) => s + r.hours, 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>Totalt <span className="mono font-semibold">{total.toFixed(2)} h</span></CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Namn</TableHead>
              <TableHead className="text-right">Timmar</TableHead>
              <TableHead className="text-right">Andel</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground py-8">Inga data</TableCell></TableRow>
            ) : rows.map((r, i) => (
              <TableRow key={i}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell className="text-right mono">{r.hours.toFixed(2)}</TableCell>
                <TableCell className="text-right mono">{total ? ((r.hours / total) * 100).toFixed(1) : '0.0'}%</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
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

function WeekGrid({ entries, from, to }: { entries: GridEntry[]; from: string; to: string }) {
  const data = useMemo(() => {
    // weeks in range, keyed by ISO year-week (using Monday as start)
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
    // rows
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
    return { weeks, rows, colTotals, grandTotal };
  }, [entries, from, to]);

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
                      {r.cells[w.key] ? r.cells[w.key].toFixed(2) : '–'}
                    </TableCell>
                  ))}
                  <TableCell className="text-right mono font-semibold">{r.total.toFixed(2)}</TableCell>
                </TableRow>
              ))}
              {data.rows.length > 0 && (
                <TableRow className="bg-muted/40 font-semibold">
                  <TableCell>Totalt</TableCell>
                  {data.weeks.map(w => (
                    <TableCell key={w.key} className="text-right mono">{data.colTotals[w.key].toFixed(2)}</TableCell>
                  ))}
                  <TableCell className="text-right mono">{data.grandTotal.toFixed(2)}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function DayGrid({ entries, from, to }: { entries: GridEntry[]; from: string; to: string }) {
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
    return { dayKeys, rows, colTotals, grandTotal };
  }, [entries, from, to]);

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
                      {r.cells[d.key] ? r.cells[d.key].toFixed(2) : '–'}
                    </TableCell>
                  ))}
                  <TableCell className="text-right mono font-semibold">{r.total.toFixed(2)}</TableCell>
                </TableRow>
              ))}
              {data.rows.length > 0 && (
                <TableRow className="bg-muted/40 font-semibold">
                  <TableCell className="sticky left-0 bg-muted z-10">Totalt</TableCell>
                  {data.dayKeys.map(d => (
                    <TableCell key={d.key} className="text-right mono">{data.colTotals[d.key].toFixed(2)}</TableCell>
                  ))}
                  <TableCell className="text-right mono">{data.grandTotal.toFixed(2)}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
