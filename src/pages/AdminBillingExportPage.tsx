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
import { formatBillingHours } from '@/lib/billing-export';
import {
  createBillingExport, deleteBillingExport, downloadBillingExport, fetchBillingExports, type BillingExport,
} from '@/lib/billing-export-service';
import { formatKronor } from '@/lib/hourly-rates';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Download, FileSpreadsheet, Loader2, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { sv } from 'date-fns/locale';

const MONTHS = [
  'Januari', 'Februari', 'Mars', 'April', 'Maj', 'Juni',
  'Juli', 'Augusti', 'September', 'Oktober', 'November', 'December',
];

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

  const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Okänt fel');

  async function loadExports() {
    setLoading(true);
    try {
      setExports(await fetchBillingExports());
    } catch (err) {
      toast({ title: 'Kunde inte läsa in exporter', description: errorText(err), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isAdmin) void loadExports();
  }, [isAdmin]);

  async function handleGenerate() {
    if (!user) return;
    setGenerating(true);
    try {
      const result = await createBillingExport({ year, month, ...monthRange(year, month) }, format(new Date(), 'yyyyMMdd-HHmmss'), user.id);
      if (!result) {
        toast({ title: 'Ingen inrapporterad tid', description: `Ingen tid är registrerad för ${MONTHS[month - 1]} ${year}.` });
        return;
      }
      const { saved, rowCount, totalHours, billableHours, totalAmount, unpricedHours } = result;
      toast({
        title: 'Debiteringsfil skapad',
        description: `${rowCount} rader, ${formatBillingHours(totalHours)} godkända timmar, varav ${formatBillingHours(billableHours)} debiterbara. Belopp: ${formatKronor(totalAmount)}.${unpricedHours > 0 ? ` ${formatBillingHours(unpricedHours)} timmar saknar timpris och ingår inte i beloppet.` : ''}`,
      });
      setExports((prev) => [saved, ...prev]);
    } catch (err) {
      toast({ title: 'Kunde inte skapa fil', description: errorText(err), variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  }

  async function handleDownload(id: string, filename: string) {
    try {
      await downloadBillingExport(id, filename);
    } catch (err) {
      toast({ title: 'Kunde inte hämta fil', description: errorText(err), variant: 'destructive' });
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Ta bort denna debiteringsfil?')) return;
    try {
      await deleteBillingExport(id);
      setExports((prev) => prev.filter((e) => e.id !== id));
      toast({ title: 'Fil borttagen' });
    } catch (err) {
      toast({ title: 'Kunde inte ta bort', description: errorText(err), variant: 'destructive' });
    }
  }

  return (
    <ProtectedPage requireAdmin>
      <div className="container mx-auto max-w-5xl space-y-6 p-4 md:p-6">
        <div>
          <h1 className="text-2xl font-semibold">Debiteringsexport</h1>
          <p className="text-sm text-muted-foreground">
            Skapa en Excel-fil för en vald månad. Alla genererade filer sparas här, även om samma period exporteras flera gånger.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Debiteringsunderlag: godkända projekttimmar med aktivitetsnummer och projektets övriga uppgifter, timpris och belopp.</li>
            <li>Summering: all inrapporterad tid per projekt, uppdelad på status.</li>
            <li>Helt godkända: användare med alla veckor inrapporterade och godkända.</li>
            <li>Ej helt godkända: användare med veckor kvar, och vilka veckor det gäller.</li>
          </ul>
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
              Skapa och ladda ner Excel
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
                    <TableHead className="text-right">Rader</TableHead>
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
                      <TableCell className="text-right">{formatBillingHours(Number(e.total_hours))}</TableCell>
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
