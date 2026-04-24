import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger
} from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Pencil, Trash2, ListChecks } from 'lucide-react';

interface Activity {
  id: string; name: string; description: string | null; active: boolean; is_absence: boolean;
}

export default function ActivitiesPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [isAbsence, setIsAbsence] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from('activities').select('*').order('name');
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else setItems((data ?? []) as any);
    setLoading(false);
  }

  function openCreate() {
    setEditing(null);
    setName(''); setDescription(''); setActive(true); setIsAbsence(false);
    setOpen(true);
  }
  function openEdit(a: Activity) {
    setEditing(a);
    setName(a.name); setDescription(a.description ?? ''); setActive(a.active); setIsAbsence(a.is_absence);
    setOpen(true);
  }

  async function save() {
    if (!name.trim()) { toast({ title: 'Namn krävs', variant: 'destructive' }); return; }
    setSaving(true);
    try {
      const payload = { name: name.trim(), description: description.trim() || null, active, is_absence: isAbsence };
      if (editing) {
        const { error } = await supabase.from('activities').update(payload).eq('id', editing.id);
        if (error) throw error;
        toast({ title: 'Aktivitet uppdaterad' });
      } else {
        const { error } = await supabase.from('activities').insert(payload);
        if (error) throw error;
        toast({ title: 'Aktivitet skapad' });
      }
      setOpen(false);
      load();
    } catch (e: any) {
      toast({ title: 'Fel', description: e.message, variant: 'destructive' });
    } finally { setSaving(false); }
  }

  async function remove(a: Activity) {
    if (!confirm(`Ta bort aktiviteten "${a.name}"?`)) return;
    const { error } = await supabase.from('activities').delete().eq('id', a.id);
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Borttagen' }); load(); }
  }

  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6 fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Aktiviteter</h1>
            <p className="text-muted-foreground mt-1">Hantera de aktivitetstyper användare kan välja vid tidrapportering</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreate} className="gap-2">
                <Plus className="h-4 w-4" /> Ny aktivitet
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editing ? 'Redigera aktivitet' : 'Ny aktivitet'}</DialogTitle>
                <DialogDescription>
                  Aktiviteter beskriver typ av arbete (t.ex. Utveckling, Möte, Frånvaro).
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label htmlFor="act-name">Namn</Label>
                  <Input id="act-name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="act-desc">Beskrivning</Label>
                  <Textarea id="act-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="act-active">Aktiv</Label>
                  <Switch id="act-active" checked={active} onCheckedChange={setActive} />
                </div>
                <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                  <div className="space-y-0.5">
                    <Label htmlFor="act-absence">Används för frånvaro</Label>
                    <p className="text-xs text-muted-foreground">
                      Markera om aktiviteten är en frånvaroorsak (t.ex. Semester, VAB, Sjukdom).
                    </p>
                  </div>
                  <Switch id="act-absence" checked={isAbsence} onCheckedChange={setIsAbsence} />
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
              <ListChecks className="h-5 w-5 text-primary" /> Alla aktiviteter
            </CardTitle>
            <CardDescription>{items.length} st</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : items.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Inga aktiviteter än.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Namn</TableHead>
                    <TableHead>Beskrivning</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-24 text-right">Åtgärd</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map(a => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">
                        <span className="inline-flex items-center gap-2">
                          {a.name}
                          {a.is_absence && (
                            <span className="text-xs px-2 py-0.5 rounded-full border border-warning/40 text-warning">Frånvaro</span>
                          )}
                        </span>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{a.description ?? '—'}</TableCell>
                      <TableCell>
                        <span className={a.active ? 'text-success font-medium' : 'text-muted-foreground'}>
                          {a.active ? 'Aktiv' : 'Inaktiv'}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(a)}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => remove(a)}>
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
