import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Pencil, Trash2, CalendarOff } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { sv } from 'date-fns/locale';
import { getSwedishHolidayName } from '@/lib/swedishHolidays';

interface BridgeDayRow {
  id: string;
  day_date: string; // yyyy-MM-dd
  name: string;
}

export default function BridgeDaysPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<BridgeDayRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BridgeDayRow | null>(null);
  const [dayDate, setDayDate] = useState('');
  const [name, setName] = useState('Klämdag');
  const [saving, setSaving] = useState(false);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from('bridge_days')
      .select('id, day_date, name')
      .order('day_date', { ascending: true });
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else setItems((data ?? []) as BridgeDayRow[]);
    setLoading(false);
  }

  function openCreate() {
    setEditing(null);
    setDayDate('');
    setName('Klämdag');
    setOpen(true);
  }
  function openEdit(b: BridgeDayRow) {
    setEditing(b);
    setDayDate(b.day_date);
    setName(b.name);
    setOpen(true);
  }

  async function save() {
    if (!dayDate) { toast({ title: 'Datum krävs', variant: 'destructive' }); return; }
    if (!name.trim()) { toast({ title: 'Namn krävs', variant: 'destructive' }); return; }
    setSaving(true);
    try {
      const payload = { day_date: dayDate, name: name.trim() };
      if (editing) {
        const { error } = await supabase.from('bridge_days').update(payload).eq('id', editing.id);
        if (error) throw error;
        toast({ title: 'Klämdag uppdaterad' });
      } else {
        const { error } = await supabase.from('bridge_days').insert(payload);
        if (error) throw error;
        toast({ title: 'Klämdag tillagd' });
      }
      setOpen(false);
      load();
    } catch (e: any) {
      toast({ title: 'Fel', description: e.message, variant: 'destructive' });
    } finally { setSaving(false); }
  }

  async function remove(b: BridgeDayRow) {
    if (!confirm(`Ta bort klämdagen ${format(parseISO(b.day_date), 'd MMMM yyyy', { locale: sv })}?`)) return;
    const { error } = await supabase.from('bridge_days').delete().eq('id', b.id);
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Borttagen' }); load(); }
  }

  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6 fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Klämdagar</h1>
            <p className="text-muted-foreground mt-1">
              Hantera klämdagar. Dessa visas som lediga dagar i tidregistreringen, precis som svenska helgdagar.
            </p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreate} className="gap-2">
                <Plus className="h-4 w-4" /> Ny klämdag
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editing ? 'Redigera klämdag' : 'Ny klämdag'}</DialogTitle>
                <DialogDescription>
                  Klämdagen behandlas som ledig dag — förväntade timmar för dagen blir 0.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label htmlFor="bd-date">Datum</Label>
                  <Input
                    id="bd-date"
                    type="date"
                    value={dayDate}
                    onChange={(e) => setDayDate(e.target.value)}
                  />
                  {dayDate && getSwedishHolidayName(parseISO(dayDate)) && (
                    <p className="text-xs text-muted-foreground">
                      OBS: {format(parseISO(dayDate), 'd MMMM yyyy', { locale: sv })} är redan en helgdag ({getSwedishHolidayName(parseISO(dayDate))}).
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bd-name">Namn</Label>
                  <Input id="bd-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="t.ex. Klämdag inför Kristi himmelsfärd" />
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
              <CalendarOff className="h-5 w-5 text-primary" /> Alla klämdagar
            </CardTitle>
            <CardDescription>{items.length} st</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : items.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Inga klämdagar än.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Datum</TableHead>
                    <TableHead>Veckodag</TableHead>
                    <TableHead>Namn</TableHead>
                    <TableHead className="w-24 text-right">Åtgärd</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map(b => {
                    const d = parseISO(b.day_date);
                    return (
                      <TableRow key={b.id}>
                        <TableCell className="font-medium">
                          {format(d, 'd MMMM yyyy', { locale: sv })}
                        </TableCell>
                        <TableCell className="text-muted-foreground capitalize">
                          {format(d, 'EEEE', { locale: sv })}
                        </TableCell>
                        <TableCell>{b.name}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(b)}>
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => remove(b)}>
                            <Trash2 className="h-3 w-3 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}
