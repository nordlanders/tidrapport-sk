import { useEffect, useState } from 'react';
import { ACTIVITY_AUDIENCES, activityAudienceLabel, type ActivityAudience } from '@/lib/activity-groups';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger
} from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Pencil, Trash2, ListChecks } from 'lucide-react';

interface Activity {
  id: string; name: string; description: string | null; active: boolean; audience: ActivityAudience;
}
interface Project { id: string; name: string; }

export default function ActivitiesPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Activity[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  // activityId -> set of projectIds it's locked to (empty = available everywhere)
  const [links, setLinks] = useState<Record<string, Set<string>>>({});
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [audience, setAudience] = useState<ActivityAudience>('all');
  const [restrict, setRestrict] = useState(false);
  const [selectedProjects, setSelectedProjects] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const [aRes, pRes, lRes] = await Promise.all([
      supabase.from('activities').select('*').order('name'),
      supabase.from('active_projects').select('id, name').eq('is_object_project', false).order('name'),
      supabase.from('activity_projects').select('activity_id, project_id'),
    ]);
    if (aRes.error) toast({ title: 'Fel', description: aRes.error.message, variant: 'destructive' });
    else setItems((aRes.data ?? []) as Activity[]);
    if (pRes.error) toast({ title: 'Fel', description: pRes.error.message, variant: 'destructive' });
    else setProjects((pRes.data ?? []).filter((p): p is Project => p.id !== null && p.name !== null));
    if (lRes.error) toast({ title: 'Fel', description: lRes.error.message, variant: 'destructive' });
    else {
      const map: Record<string, Set<string>> = {};
      (lRes.data ?? []).forEach((r) => {
        if (!map[r.activity_id]) map[r.activity_id] = new Set();
        map[r.activity_id].add(r.project_id);
      });
      setLinks(map);
    }
    setLoading(false);
  }

  function openCreate() {
    setEditing(null);
    setName(''); setDescription(''); setActive(true);
    setAudience('all');
    setRestrict(false); setSelectedProjects(new Set());
    setOpen(true);
  }
  function openEdit(a: Activity) {
    setEditing(a);
    setName(a.name); setDescription(a.description ?? ''); setActive(a.active);
    setAudience(a.audience);
    const linked = links[a.id] ?? new Set<string>();
    setRestrict(linked.size > 0);
    setSelectedProjects(new Set(linked));
    setOpen(true);
  }

  function toggleProject(pid: string) {
    setSelectedProjects(prev => {
      const next = new Set(prev);
      if (next.has(pid)) next.delete(pid); else next.add(pid);
      return next;
    });
  }

  async function syncLinks(activityId: string) {
    const desired = restrict ? selectedProjects : new Set<string>();
    const current = links[activityId] ?? new Set<string>();
    const toAdd = [...desired].filter(p => !current.has(p));
    const toRemove = [...current].filter(p => !desired.has(p));
    if (toAdd.length > 0) {
      const { error } = await supabase.from('activity_projects')
        .insert(toAdd.map(project_id => ({ activity_id: activityId, project_id })));
      if (error) throw error;
    }
    if (toRemove.length > 0) {
      const { error } = await supabase.from('activity_projects').delete()
        .eq('activity_id', activityId).in('project_id', toRemove);
      if (error) throw error;
    }
  }

  async function save() {
    if (!name.trim()) { toast({ title: 'Namn krävs', variant: 'destructive' }); return; }
    if (restrict && selectedProjects.size === 0) {
      toast({ title: 'Välj minst ett projekt', description: 'Eller stäng av låsningen för att göra aktiviteten tillgänglig för alla projekt.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const payload = { name: name.trim(), description: description.trim() || null, active, audience };
      let activityId: string;
      if (editing) {
        const { error } = await supabase.from('activities').update(payload).eq('id', editing.id);
        if (error) throw error;
        activityId = editing.id;
      } else {
        const { data, error } = await supabase.from('activities').insert(payload).select('id').single();
        if (error) throw error;
        activityId = data.id;
      }
      await syncLinks(activityId);
      toast({ title: editing ? 'Aktivitet uppdaterad' : 'Aktivitet skapad' });
      setOpen(false);
      load();
    } catch (e: unknown) {
      toast({ title: 'Fel', description: e instanceof Error ? e.message : 'Kunde inte spara aktiviteten.', variant: 'destructive' });
    } finally { setSaving(false); }
  }

  async function remove(a: Activity) {
    if (!confirm(`Ta bort aktiviteten "${a.name}"?`)) return;
    const { error } = await supabase.from('activities').delete().eq('id', a.id);
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Borttagen' }); load(); }
  }

  function projectsBadge(a: Activity) {
    const linked = links[a.id];
    if (!linked || linked.size === 0) {
      return <Badge variant="secondary">Alla projekt</Badge>;
    }
    const names = projects.filter(p => linked.has(p.id)).map(p => p.name);
    return (
      <span className="text-sm">
        <Badge variant="outline" className="mr-1">{linked.size} projekt</Badge>
        <span className="text-muted-foreground">{names.slice(0, 3).join(', ')}{names.length > 3 ? '…' : ''}</span>
      </span>
    );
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
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editing ? 'Redigera aktivitet' : 'Ny aktivitet'}</DialogTitle>
                <DialogDescription>
                  Aktiviteter beskriver typ av arbete (t.ex. Utveckling, Möte, Förvaltning).
                  Som standard är aktiviteter tillgängliga för <strong>alla projekt</strong>.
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
                <div className="sk-form-control">
                  <label className="sk-form-label !font-normal" htmlFor="act-audience">Användargrupp</label>
                  <select id="act-audience" className="sk-form-select sk-form-select-md !font-normal" value={audience}
                    onChange={e => setAudience(e.target.value as ActivityAudience)} aria-describedby="act-audience-help">
                    {ACTIVITY_AUDIENCES.map(value => <option key={value} value={value}>{activityAudienceLabel(value)}</option>)}
                  </select>
                  <p id="act-audience-help" className="sk-form-helper-text">
                    Chefer avser linjechefer. Administratörer kan välja alla aktiviteter.
                    Gruppvalet gäller tillsammans med eventuell projektlåsning. Tidigare registreringar finns kvar.
                  </p>
                </div>
                <div className="border-t pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="act-restrict">Lås till specifika projekt</Label>
                      <p className="text-xs text-muted-foreground mt-1">
                        {restrict
                          ? 'Aktiviteten visas endast för valda projekt.'
                          : 'Aktiviteten är tillgänglig för alla projekt.'}
                      </p>
                    </div>
                    <Switch id="act-restrict" checked={restrict} onCheckedChange={setRestrict} />
                  </div>
                  {restrict && (
                    <div className="max-h-56 overflow-y-auto rounded-md border p-2 space-y-1">
                      {projects.length === 0 ? (
                        <p className="text-sm text-muted-foreground p-2">Inga aktiva projekt.</p>
                      ) : projects.map(p => (
                        <label key={p.id} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-muted cursor-pointer">
                          <Checkbox
                            checked={selectedProjects.has(p.id)}
                            onCheckedChange={() => toggleProject(p.id)}
                          />
                          <span className="text-sm">{p.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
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
                    <TableHead>Tillgänglig för</TableHead>
                    <TableHead>Användargrupp</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-24 text-right">Åtgärd</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map(a => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{a.name}</TableCell>
                      <TableCell className="text-muted-foreground">{a.description ?? '—'}</TableCell>
                      <TableCell>{projectsBadge(a)}</TableCell>
                      <TableCell>{activityAudienceLabel(a.audience)}</TableCell>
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
