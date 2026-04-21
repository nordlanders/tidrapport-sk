import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import {
  Loader2, Plus, Pencil, Trash2, Clock, ChevronLeft, ChevronRight, Send
} from 'lucide-react';
import {
  format, addDays, startOfWeek, endOfWeek, addWeeks, parseISO, isSameDay
} from 'date-fns';
import { sv } from 'date-fns/locale';
import { StatusBadge } from '@/components/StatusBadge';

interface Project { id: string; name: string; customer: { name: string } | null; }
interface Entry {
  id: string; entry_date: string; start_time: string | null; end_time: string | null;
  hours: number; description: string | null; status: string; project_id: string;
  project: { name: string; customer: { name: string } | null } | null;
}

function calcHours(start: string, end: string): number {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  let mins = (eh * 60 + em) - (sh * 60 + sm);
  if (mins < 0) mins += 24 * 60;
  return Math.round((mins / 60) * 100) / 100;
}

export default function TimePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [weekStart, setWeekStart] = useState<Date>(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [saving, setSaving] = useState(false);

  // form
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [hours, setHours] = useState('');
  const [projectId, setProjectId] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => { if (user) load(); }, [user, weekStart]);

  async function load() {
    setLoading(true);
    const ws = format(weekStart, 'yyyy-MM-dd');
    const we = format(endOfWeek(weekStart, { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const [{ data: projData }, { data: entryData }] = await Promise.all([
      supabase.from('projects').select('id, name, customer:customers(name)').eq('active', true).order('name'),
      supabase.from('time_entries')
        .select('id, entry_date, start_time, end_time, hours, description, status, project_id, project:projects(name, customer:customers(name))')
        .eq('user_id', user!.id)
        .gte('entry_date', ws).lte('entry_date', we)
        .order('entry_date', { ascending: true }),
    ]);
    setProjects((projData ?? []) as any);
    setEntries((entryData ?? []) as any);
    setLoading(false);
  }

  function openCreate(forDate?: Date) {
    setEditing(null);
    setDate(format(forDate ?? new Date(), 'yyyy-MM-dd'));
    setStartTime(''); setEndTime(''); setHours('');
    setProjectId(projects[0]?.id ?? '');
    setDescription('');
    setDialogOpen(true);
  }

  function openEdit(e: Entry) {
    setEditing(e);
    setDate(e.entry_date);
    setStartTime(e.start_time ?? '');
    setEndTime(e.end_time ?? '');
    setHours(String(e.hours));
    setProjectId(e.project_id);
    setDescription(e.description ?? '');
    setDialogOpen(true);
  }

  async function save() {
    if (!projectId || !date) {
      toast({ title: 'Saknas information', description: 'Välj projekt och datum.', variant: 'destructive' });
      return;
    }
    let computedHours = Number(hours);
    if (startTime && endTime) computedHours = calcHours(startTime, endTime);
    if (!computedHours || computedHours <= 0) {
      toast({ title: 'Ogiltig tid', description: 'Ange start/sluttid eller antal timmar.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        user_id: user!.id,
        project_id: projectId,
        entry_date: date,
        start_time: startTime || null,
        end_time: endTime || null,
        hours: computedHours,
        description: description.trim() || null,
      };
      if (editing) {
        const { error } = await supabase.from('time_entries').update(payload).eq('id', editing.id);
        if (error) throw error;
        toast({ title: 'Tidpost uppdaterad' });
      } else {
        const { error } = await supabase.from('time_entries').insert(payload);
        if (error) throw error;
        toast({ title: 'Tidpost skapad' });
      }
      setDialogOpen(false);
      load();
    } catch (e: any) {
      toast({ title: 'Fel', description: e.message, variant: 'destructive' });
    } finally { setSaving(false); }
  }

  async function remove(id: string) {
    if (!confirm('Ta bort denna tidpost?')) return;
    const { error } = await supabase.from('time_entries').delete().eq('id', id);
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Borttagen' }); load(); }
  }

  async function submitWeek() {
    const draftIds = entries.filter(e => e.status === 'draft').map(e => e.id);
    if (draftIds.length === 0) {
      toast({ title: 'Inget att skicka', description: 'Inga utkast denna vecka.' });
      return;
    }
    const { error } = await supabase.from('time_entries').update({ status: 'submitted' }).in('id', draftIds);
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Vecka inskickad', description: `${draftIds.length} poster skickade för godkännande.` }); load(); }
  }

  const days = Array.from({ length: 7 }).map((_, i) => addDays(weekStart, i));
  const totalWeek = entries.reduce((s, e) => s + Number(e.hours), 0);

  return (
    <ProtectedPage>
      <div className="space-y-6 fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Tidregistrering</h1>
            <p className="text-muted-foreground mt-1">Registrera och hantera dina arbetstider</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => setWeekStart(addWeeks(weekStart, -1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="px-4 py-2 border rounded-md bg-muted/30 text-sm font-medium min-w-[200px] text-center">
              v.{format(weekStart, 'w', { locale: sv })} • {format(weekStart, 'd MMM', { locale: sv })} – {format(endOfWeek(weekStart, { weekStartsOn: 1 }), 'd MMM yyyy', { locale: sv })}
            </div>
            <Button variant="outline" size="icon" onClick={() => setWeekStart(addWeeks(weekStart, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="outline" onClick={() => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))}>
              Idag
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary" />
                Veckovy
              </CardTitle>
              <CardDescription>
                Totalt: <span className="mono font-semibold">{totalWeek.toFixed(2)} h</span>
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={submitWeek} className="gap-2">
                <Send className="h-4 w-4" /> Skicka in vecka
              </Button>
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={() => openCreate()} className="gap-2">
                    <Plus className="h-4 w-4" /> Ny tidpost
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[525px]">
                  <DialogHeader>
                    <DialogTitle>{editing ? 'Redigera tidpost' : 'Ny tidpost'}</DialogTitle>
                    <DialogDescription>
                      {editing ? 'Uppdatera tidsregistreringen.' : 'Registrera en arbetspass.'}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="te-date">Datum</Label>
                      <Input id="te-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="te-project">Projekt</Label>
                      <Select value={projectId} onValueChange={setProjectId}>
                        <SelectTrigger id="te-project">
                          <SelectValue placeholder="Välj projekt" />
                        </SelectTrigger>
                        <SelectContent>
                          {projects.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name}{p.customer ? ` — ${p.customer.name}` : ''}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="te-start">Starttid</Label>
                        <Input id="te-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="te-end">Sluttid</Label>
                        <Input id="te-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="te-hours">Eller antal timmar</Label>
                      <Input id="te-hours" type="number" step="0.25" min="0" placeholder="t.ex. 7.5"
                        value={hours} onChange={(e) => setHours(e.target.value)} />
                      <p className="text-xs text-muted-foreground">
                        Om start/sluttid är ifyllda används de för att räkna ut timmar automatiskt.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="te-desc">Beskrivning</Label>
                      <Textarea id="te-desc" rows={3} placeholder="Vad arbetade du med?"
                        value={description} onChange={(e) => setDescription(e.target.value)} />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setDialogOpen(false)}>Avbryt</Button>
                    <Button onClick={save} disabled={saving}>
                      {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Spara
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : projects.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                Inga aktiva projekt finns. Be admin lägga till projekt.
              </p>
            ) : (
              <div className="space-y-3">
                {days.map((d) => {
                  const dayEntries = entries.filter((e) => isSameDay(parseISO(e.entry_date), d));
                  const dayTotal = dayEntries.reduce((s, e) => s + Number(e.hours), 0);
                  return (
                    <div key={d.toISOString()} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <span className="font-semibold">{format(d, 'EEEE', { locale: sv })}</span>
                          <span className="text-sm text-muted-foreground">{format(d, 'd MMM', { locale: sv })}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="mono text-sm font-medium">{dayTotal.toFixed(2)} h</span>
                          <Button size="sm" variant="ghost" onClick={() => openCreate(d)}>
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      {dayEntries.length === 0 ? (
                        <p className="text-sm text-muted-foreground italic">Inga poster</p>
                      ) : (
                        <div className="space-y-2">
                          {dayEntries.map((e) => (
                            <div key={e.id} className="flex items-center justify-between gap-3 bg-muted/30 rounded-md px-3 py-2">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-medium text-sm truncate">{e.project?.name}</span>
                                  <StatusBadge status={e.status} />
                                </div>
                                {e.description && (
                                  <p className="text-xs text-muted-foreground truncate">{e.description}</p>
                                )}
                              </div>
                              <span className="mono text-sm font-medium">{Number(e.hours).toFixed(2)} h</span>
                              {e.status !== 'approved' && (
                                <div className="flex gap-1">
                                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(e)}>
                                    <Pencil className="h-3 w-3" />
                                  </Button>
                                  {e.status === 'draft' && (
                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => remove(e.id)}>
                                      <Trash2 className="h-3 w-3 text-destructive" />
                                    </Button>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}
