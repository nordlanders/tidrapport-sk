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
import { Loader2, Plus, Pencil, Trash2, CalendarOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface AbsenceReason {
  id: string; name: string; description: string | null; active: boolean; is_default: boolean;
}

export default function AbsencePage() {
  const { toast } = useToast();
  const [items, setItems] = useState<AbsenceReason[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AbsenceReason | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from('absence_reasons').select('*').order('name');
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else setItems((data ?? []) as any);
    setLoading(false);
  }

  function openCreate() {
    setEditing(null);
    setName(''); setDescription(''); setActive(true); setIsDefault(false);
    setOpen(true);
  }
  function openEdit(a: AbsenceReason) {
    setEditing(a);
    setName(a.name); setDescription(a.description ?? ''); setActive(a.active); setIsDefault(a.is_default);
    setOpen(true);
  }

  async function save() {
    if (!name.trim()) { toast({ title: 'Namn krävs', variant: 'destructive' }); return; }
    setSaving(true);
    try {
      const payload = { name: name.trim(), description: description.trim() || null, active, is_default: isDefault };
      if (editing) {
        const { error } = await supabase.from('absence_reasons').update(payload).eq('id', editing.id);
        if (error) throw error;
        toast({ title: 'Frånvaroorsak uppdaterad' });
      } else {
        const { error } = await supabase.from('absence_reasons').insert(payload);
        if (error) throw error;
        toast({ title: 'Frånvaroorsak skapad' });
      }
      setOpen(false);
      load();
    } catch (e: any) {
      toast({ title: 'Fel', description: e.message, variant: 'destructive' });
    } finally { setSaving(false); }
  }

  async function remove(a: AbsenceReason) {
    if (!confirm(`Ta bort frånvaroorsaken "${a.name}"?`)) return;
    const { error } = await supabase.from('absence_reasons').delete().eq('id', a.id);
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Borttagen' }); load(); }
  }

  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6 fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Frånvaroorsaker</h1>
            <p className="text-muted-foreground mt-1">
              Hantera de frånvaroorsaker användare kan välja vid tidrapportering (t.ex. Semester, VAB, Sjukdom).
            </p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreate} className="gap-2">
                <Plus className="h-4 w-4" /> Ny orsak
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editing ? 'Redigera frånvaroorsak' : 'Ny frånvaroorsak'}</DialogTitle>
                <DialogDescription>
                  Frånvaroorsaker väljs av användare när de rapporterar frånvaro istället för projekt.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label htmlFor="abs-name">Namn</Label>
                  <Input id="abs-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="T.ex. Semester" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="abs-desc">Beskrivning</Label>
                  <Textarea id="abs-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="abs-active">Aktiv</Label>
                  <Switch id="abs-active" checked={active} onCheckedChange={setActive} />
                </div>
                <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                  <div className="space-y-0.5">
                    <Label htmlFor="abs-default">Visa som standardrad för alla</Label>
                    <p className="text-xs text-muted-foreground">
                      Frånvaroorsaken läggs automatiskt till som en rad i tidsregistreringen för alla användare varje vecka.
                    </p>
                  </div>
                  <Switch id="abs-default" checked={isDefault} onCheckedChange={setIsDefault} />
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
              <CalendarOff className="h-5 w-5 text-primary" /> Alla frånvaroorsaker
            </CardTitle>
            <CardDescription>{items.length} st</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : items.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Inga frånvaroorsaker än.</p>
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
                        <div className="flex items-center gap-2">
                          {a.name}
                          {a.is_default && <Badge variant="secondary" className="text-xs">Standardrad</Badge>}
                        </div>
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
