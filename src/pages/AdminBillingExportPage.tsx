import { useEffect, useMemo, useState } from 'react';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Download, FileSpreadsheet, Loader2, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { sv } from 'date-fns/locale';

const MONTHS = [
  'Januari', 'Februari', 'Mars', 'April', 'Maj', 'Juni',
  'Juli', 'Augusti', 'September', 'Oktober', 'November', 'December',
];

interface BillingExport {
  id: string;
  period_year: number;
  period_month: number;
  filename: string;
  row_count: number;
  total_hours: number;
  created_at: string;
  created_by: string | null;
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function monthRange(year: number, month: number): { from: string; to: string } {
  const from = `${year}-${pad(month)}-01`;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const lastDay = new Date(nextYear, nextMonth - 1, 0).getDate();
  const to = `${year}-${pad(month)}-${pad(lastDay)}`;
  return { from, to };
}

function csvEscape(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",;\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatSwedishNumber(n: number): string {
  return n.toFixed(2).replace('.', ',');
}

function downloadCsv(filename: string, content: string) {
  // Add BOM so Excel opens as UTF-8
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function AdminBillingExportPage() {
  const { user, isAdmin } = useAuth();
  const { toast } = useToast();
  const now = new Date();
  const [year, setYear] = useState<number>(now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() === 0 ? 12 : now.getMonth());
  const [generating, setGenerating] = useState(false);
  const [exports, setExports] = useState<BillingExport[]>([]);
  const [loading, setLoading] = useState(true);

  const years = useMemo(() => {
    const y = now.getFullYear();
    return [y - 2, y - 1, y, y + 1];
  }, [now]);

  async function loadExports() {
    setLoading(true);
    const { data, error } = await supabase
      .from('billing_exports')
      .select('id, period_year, period_month, filename, row_count, total_hours, created_at, created_by')
      .order('period_year', { ascending: false })
      .order('period_month', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) {
      toast({ title: 'Kunde inte läsa in exporter', description: error.message, variant: 'destructive' });
    } else {
      setExports((data ?? []) as BillingExport[]);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (isAdmin) void loadExports();
  }, [isAdmin]);

  async function handleGenerate() {
    if (!user) return;
    setGenerating(true);
    try {
      const { from, to } = monthRange(year, month);

      // Load billable time types
      const { data: tt, error: ttErr } = await supabase
        .from('time_types')
        .select('id, code, billable');
      if (ttErr) throw ttErr;
      const billableIds = new Set((tt ?? []).filter(t => t.billable).map(t => t.id));
      // Fallback: codes where every variant is billable (unambiguous). Used when a
      // legacy or admin-inserted entry has time_type_id = NULL.
      const codeCounts = new Map<string, { total: number; billable: number }>();
      for (const t of tt ?? []) {
        const c = codeCounts.get(t.code) ?? { total: 0, billable: 0 };
        c.total += 1;
        if (t.billable) c.billable += 1;
        codeCounts.set(t.code, c);
      }
      const unambiguouslyBillableCodes = new Set(
        Array.from(codeCounts.entries())
          .filter(([, v]) => v.total > 0 && v.total === v.billable)
          .map(([k]) => k),
      );

      // Load approved time entries within the month, non-absence
      const { data: entries, error: entErr } = await supabase
        .from('time_entries')
        .select('project_id, activity_id, hours, time_type, time_type_id, is_absence, status, entry_date')
        .eq('status', 'approved')
        .eq('is_absence', false)
        .gte('entry_date', from)
        .lte('entry_date', to);
      if (entErr) throw entErr;

      // time type lookup by id and by code (for fallback)
      const ttById = new Map<string, { code: string; billable: boolean }>();
      const ttByCode = new Map<string, { id: string; code: string; billable: boolean }>();
      for (const t of tt ?? []) {
        ttById.set(t.id, { code: t.code, billable: !!t.billable });
        // Prefer a billable variant when code has duplicates
        const existing = ttByCode.get(t.code);
        if (!existing || (t.billable && !existing.billable)) {
          ttByCode.set(t.code, { id: t.id, code: t.code, billable: !!t.billable });
        }
      }

      // Aggregate by project + activity + time_type
      type Key = string;
      const agg = new Map<Key, {
        project_id: string;
        activity_id: string | null;
        time_type_code: string;
        hours: number;
      }>();
      for (const e of entries ?? []) {
        if (!e.project_id) continue;
        let code: string | null = null;
        let isBillable = false;
        if (e.time_type_id && ttById.has(e.time_type_id)) {
          const t = ttById.get(e.time_type_id)!;
          code = t.code;
          isBillable = t.billable;
        } else if (e.time_type) {
          // Legacy/admin-inserted rows: fall back to code when unambiguously billable
          code = e.time_type;
          isBillable = unambiguouslyBillableCodes.has(e.time_type);
        }
        if (!isBillable || !code) continue;
        const key = `${e.project_id}|${e.activity_id ?? ''}|${code}`;
        const cur = agg.get(key);
        if (cur) {
          cur.hours += Number(e.hours);
        } else {
          agg.set(key, {
            project_id: e.project_id,
            activity_id: e.activity_id ?? null,
            time_type_code: code,
            hours: Number(e.hours),
          });
        }
      }

      if (agg.size === 0) {
        toast({
          title: 'Inga debiterbara timmar',
          description: `Inga godkända debiterbara timmar hittades för ${MONTHS[month - 1]} ${year}.`,
        });
        setGenerating(false);
        return;
      }

      // Load projects with customer
      const projectIds = Array.from(new Set(Array.from(agg.values()).map(v => v.project_id)));
      const activityIds = Array.from(new Set(
        Array.from(agg.values()).map(v => v.activity_id).filter((x): x is string => !!x),
      ));
      const [{ data: projects, error: pErr }, actRes] = await Promise.all([
        supabase
          .from('projects')
          .select('id, name, economic_project_number, is_capex, customer_id, customers(name)')
          .in('id', projectIds),
        activityIds.length
          ? supabase.from('activities').select('id, name').in('id', activityIds)
          : Promise.resolve({ data: [] as { id: string; name: string }[], error: null }),
      ]);
      if (pErr) throw pErr;
      if (actRes.error) throw actRes.error;
      const projectById = new Map<string, any>((projects ?? []).map((p: any) => [p.id, p]));
      const activityById = new Map<string, string>((actRes.data ?? []).map((a: any) => [a.id, a.name]));

      type Row = {
        economic_project_number: string;
        project_name: string;
        customer: string;
        is_capex: boolean;
        activity_name: string;
        time_type: string;
        hours: number;
      };
      const rows: Row[] = (Array.from(agg.values())
        .map((v) => {
          const p = projectById.get(v.project_id);
          return {
            economic_project_number: p?.economic_project_number ?? '',
            project_name: p?.name ?? '',
            customer: p?.customers?.name ?? '',
            is_capex: !!p?.is_capex,
            activity_name: v.activity_id ? (activityById.get(v.activity_id) ?? '') : '',
            time_type: v.time_type_code,
            hours: v.hours,
            _hasCustomer: !!p?.customer_id,
            _hasEconNumber: !!(p?.economic_project_number && String(p.economic_project_number).trim()),
          };
        })
        // Only include projects that are actually billable externally:
        // must have a customer or an economic project number.
        .filter((r) => r._hasCustomer || r._hasEconNumber)
        .map(({ _hasCustomer, _hasEconNumber, ...r }) => r);

      if (rows.length === 0) {
        toast({
          title: 'Inga debiterbara timmar',
          description: `Inga godkända debiterbara timmar på projekt med kund eller ekonomiskt projektnummer hittades för ${MONTHS[month - 1]} ${year}.`,
        });
        setGenerating(false);
        return;
      }

      rows.sort((a, b) => {
        const pn = (a.economic_project_number && b.economic_project_number)
          ? a.economic_project_number.localeCompare(b.economic_project_number)
          : a.economic_project_number ? -1
          : b.economic_project_number ? 1
          : a.project_name.localeCompare(b.project_name, 'sv');
        if (pn !== 0) return pn;
        const an = a.activity_name.localeCompare(b.activity_name, 'sv');
        if (an !== 0) return an;
        return a.time_type.localeCompare(b.time_type, 'sv');
      });

      const header = ['Ekonomiskt projektnummer', 'Projekt', 'Kund', 'CAPEX', 'Aktivitet', 'Tidstyp', 'Timmar'];
      const lines: string[] = [];
      lines.push(header.map(csvEscape).join(';'));
      let totalHours = 0;
      for (const r of rows) {
        totalHours += r.hours;
        lines.push([
          r.economic_project_number,
          r.project_name,
          r.customer,
          r.is_capex ? 'Ja' : 'Nej',
          r.activity_name,
          r.time_type,
          formatSwedishNumber(r.hours),
        ].map(csvEscape).join(';'));
      }
      lines.push(['', '', '', '', '', 'Totalt', formatSwedishNumber(totalHours)].map(csvEscape).join(';'));


      const csv = lines.join('\r\n') + '\r\n';
      const stamp = format(new Date(), 'yyyyMMdd-HHmmss');
      const filename = `debitering_${year}-${pad(month)}_${stamp}.csv`;

      const { data: inserted, error: insErr } = await supabase
        .from('billing_exports')
        .insert({
          period_year: year,
          period_month: month,
          filename,
          csv_content: csv,
          row_count: rows.length,
          total_hours: Number(totalHours.toFixed(2)),
          created_by: user.id,
        })
        .select('id, period_year, period_month, filename, row_count, total_hours, created_at, created_by')
        .single();
      if (insErr) throw insErr;

      downloadCsv(filename, csv);
      toast({
        title: 'Debiteringsfil skapad',
        description: `${rows.length} projekt, ${formatSwedishNumber(totalHours)} timmar.`,
      });
      setExports((prev) => [inserted as BillingExport, ...prev]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Okänt fel';
      toast({ title: 'Kunde inte skapa fil', description: message, variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  }

  async function handleDownload(id: string, filename: string) {
    const { data, error } = await supabase
      .from('billing_exports')
      .select('csv_content')
      .eq('id', id)
      .single();
    if (error || !data) {
      toast({ title: 'Kunde inte hämta fil', description: error?.message ?? '', variant: 'destructive' });
      return;
    }
    downloadCsv(filename, data.csv_content);
  }

  async function handleDelete(id: string) {
    if (!confirm('Ta bort denna debiteringsfil?')) return;
    const { error } = await supabase.from('billing_exports').delete().eq('id', id);
    if (error) {
      toast({ title: 'Kunde inte ta bort', description: error.message, variant: 'destructive' });
      return;
    }
    setExports((prev) => prev.filter((e) => e.id !== id));
    toast({ title: 'Fil borttagen' });
  }

  return (
    <ProtectedPage requireAdmin>
      <div className="container mx-auto max-w-5xl space-y-6 p-4 md:p-6">
        <div>
          <h1 className="text-2xl font-semibold">Debiteringsexport</h1>
          <p className="text-sm text-muted-foreground">
            Skapa en CSV-fil med godkända debiterbara timmar per projekt för en vald månad. Alla
            genererade filer sparas här, även om samma period exporteras flera gånger.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Skapa ny fil</CardTitle>
            <CardDescription>Välj period för debiteringen.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-4">
            <div className="space-y-1">
              <Label>År</Label>
              <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {years.map((y) => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Månad</Label>
              <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m, i) => (
                    <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleGenerate} disabled={generating} className="gap-2">
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
              Skapa och ladda ner CSV
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tidigare filer</CardTitle>
            <CardDescription>Alla sparade debiteringsfiler, senaste först.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Läser in…
              </div>
            ) : exports.length === 0 ? (
              <p className="text-sm text-muted-foreground">Inga filer skapade ännu.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Period</TableHead>
                    <TableHead>Filnamn</TableHead>
                    <TableHead className="text-right">Projekt</TableHead>
                    <TableHead className="text-right">Timmar</TableHead>
                    <TableHead>Skapad</TableHead>
                    <TableHead className="w-32 text-right">Åtgärder</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {exports.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>{MONTHS[e.period_month - 1]} {e.period_year}</TableCell>
                      <TableCell className="font-mono text-xs">{e.filename}</TableCell>
                      <TableCell className="text-right">{e.row_count}</TableCell>
                      <TableCell className="text-right">{formatSwedishNumber(Number(e.total_hours))}</TableCell>
                      <TableCell>{format(new Date(e.created_at), 'yyyy-MM-dd HH:mm', { locale: sv })}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Ladda ner"
                            onClick={() => handleDownload(e.id, e.filename)}
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Ta bort"
                            onClick={() => handleDelete(e.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}
