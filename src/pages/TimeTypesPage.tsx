import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Pencil, Trash2, Timer } from 'lucide-react';

type TimeTypeCode = 'normal' | 'overtime_simple' | 'overtime_qualified';

interface TimeTypeRow {
  id: string;
  code: TimeTypeCode;
  name: string;
  billable: boolean;
  active: boolean;
  sort_order: number;
}

const CODE_OPTIONS: { value: TimeTypeCode; label: string }[] = [
  { value: 'normal', label: 'Normaltid' },
  { value: 'overtime_simple', label: 'Övertid enkel' },
  { value: 'overtime_qualified', label: 'Övertid kvalificerad' },
];

export default function TimeTypesPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<TimeTypeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TimeTypeRow | null>(null);
  const [code, setCode] = useState<TimeTypeCode>('normal');
  const [name, setName] = useState('');
  const [billable, setBillable] = useState(true);
  const [active, setActive] = useState(true);
  const [sortOrder, setSortOrder] = useState<number>(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from('time_types')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else setItems((data ?? []) as any);
    setLoading(false);
  }

  function openCreate() {
    setEditing(null);
    // Default to first code that isn't already used
    const used = new Set(items.map(i => i.code));
    const next = CODE_OPTIONS.find(o => !used.has(o.value))?.value ?? 'normal';
    setCode(next);
    setName(CODE_OPTIONS.find(o => o.value === next)?.label ?? '');
    setBillable(true);
    setActive(true);
    setSortOrder(items.length + 1);
    setOpen(true);
  }
  function openEdit(t: TimeTypeRow) {
    setEditing(t);
    setCode(t.code);
    setName(t.name);
    setBillable(t.billable);
    setActive(t.active);
    setSortOrder(t.sort_order);
    setOpen(true);
  }

  async function save() {
    if (!name.trim()) { toast({ title: 'Namn krävs', variant: 'destructive' }); return; }
    setSaving(true);
    try {
      const payload = {
        code,
        name: name.trim(),
        billable,
        active,
        sort_order: Number.isFinite(sortOrder) ? sortOrder : 0,
      };
      if (editing) {
        const { error } = await supabase.from('time_types').update(payload).eq('id', editing.id);
        if (error) throw error;
        toast({ title: 'Tidstyp uppdaterad' });
      } else {
        const { error } = await supabase.from('time_types').insert(payload);
        if (error) throw error;
        toast({ title: 'Tidstyp skapad' });
      }
      setOpen(false);
      load();
    } catch (e: any) {
      toast({ title: 'Fel', description: e.message, variant: 'destructive' });
    } finally { setSaving(false); }
  }

  async function toggleBillable(t: TimeTypeRow, value: boolean) {
    const { error } = await supabase.from('time_types').update({ billable: value }).eq('id', t.id);
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else { setItems(prev => prev.map(x => x.id === t.id ? { ...x, billable: value } : x)); }
  }

  async function toggleActive(t: TimeTypeRow, value: boolean) {
    const { error } = await supabase.from('time_types').update({ active: value }).eq('id', t.id);
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else { setItems(prev => prev.map(x => x.id === t.id ? { ...x, active: value } : x)); }
  }

  async function remove(t: TimeTypeRow) {
    if (!confirm(`Ta bort tidstypen "${t.name}"? Befintliga tidrapporter påverkas inte, men typen försvinner ur listan.`)) return;
    const { error } = await supabase.from('time_types').delete().eq('id', t.id);
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Borttagen' }); load(); }
  }

  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6 fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Tidstyper</h1>
            <p className="text-muted-foreground mt-1">
              Hantera tidstyper (t.ex. Normaltid, Övertid) och om de är debiterbara.
            </p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreate} className="gap-2">
                <Plus className="h-4 w-4" /> Ny tidstyp
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editing ? 'Redigera tidstyp' : 'Ny tidstyp'}</DialogTitle>
                <DialogDescription>
                  Tidstyper visas i rullistan vid tidrapportering. Markera om typen ska räknas som debiterbar tid.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label htmlFor="tt-code">Kod</Label>
                  <select
                    id="tt-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value as TimeTypeCode)}
                    disabled={!!editing}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    {CODE_OPTIONS.map(o => (
                      <option key={o.value} value={o.value}>{o.label} ({o.value})</option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">
                    Koden kan inte ändras efteråt eftersom befintliga tidrapporter refererar till den.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tt-name">Namn (visas för användare)</Label>
                  <Input id="tt-name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tt-sort">Sorteringsordning</Label>
                  <Input
                    id="tt-sort"
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Number(e.target.value))}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="tt-billable">Debiterbar</Label>
                    <p className="text-xs text-muted-foreground">Räknas som fakturerbar tid i rapporter.</p>
                  </div>
                  <Switch id="tt-billable" checked={billable} onCheckedChange={setBillable} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="tt-active">Aktiv</Label>
                  <Switch id="tt-active" checked={active} onCheckedChange={setActive} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Avbryt</Button>
                <Button onClick={save} disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Spara
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Timer className="h-5 w-5 text-primary" /> Alla tidstyper
            </CardTitle>
            <CardDescription>{items.length} st</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : items.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Inga tidstyper än.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Namn</TableHead>
                    <TableHead>Kod</TableHead>
                    <TableHead>Ordning</TableHead>
                    <TableHead>Debiterbar</TableHead>
                    <TableHead>Aktiv</TableHead>
                    <TableHead className="w-24 text-right">Åtgärd</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map(t => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium">{t.name}</TableCell>
                      <TableCell className="text-muted-foreground font-mono text-xs">{t.code}</TableCell>
                      <TableCell className="text-muted-foreground">{t.sort_order}</TableCell>
                      <TableCell>
                        <Switch checked={t.billable} onCheckedChange={(v) => toggleBillable(t, v)} />
                      </TableCell>
                      <TableCell>
                        <Switch checked={t.active} onCheckedChange={(v) => toggleActive(t, v)} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(t)}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => remove(t)}>
                          <Trash2 className="h-3 w-3 text-destructive" />
                        </Button>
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
