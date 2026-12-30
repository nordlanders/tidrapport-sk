import { useEffect, useMemo, useState } from 'react';
import ProtectedPage from '@/components/layout/ProtectedPage';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import { fetchObjectActivityIds } from '@/lib/object-activities-service';
import { fetchSelectableActivities, mergeActivityOptions, type ActivityOption } from '@/lib/activity-groups-service';
import { useToast } from '@/hooks/use-toast';
import { StatusBadge } from '@/components/StatusBadge';
import { addDays, addWeeks, endOfWeek, format, startOfWeek } from 'date-fns';
import { sv } from 'date-fns/locale';
import {
  CalendarIcon, ChevronLeft, ChevronRight, Loader2, Plus, Trash2, Unlock, Undo2,
} from 'lucide-react';

interface UserOption {
  id: string;
  full_name: string | null;
  email: string;
}

interface Entry {
  id: string;
  entry_date: string;
  hours: number;
  status: string;
  is_absence: boolean;
  description: string | null;
  project_id: string | null;
  activity_id: string | null;
  absence_reason_id: string | null;
  time_type: string;
}

interface ProjectOption { id: string; name: string; is_object_project: boolean | null }
interface AbsenceOption { id: string; name: string }
interface TimeTypeOption { id: string; code: string; billable: boolean }

function fmt(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function AdminAdjustPage() {
  const { user, isAdmin } = useAuth();
  const { toast } = useToast();

  const [users, setUsers] = useState<UserOption[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [weekStart, setWeekStart] = useState<Date>(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectMetadata, setProjectMetadata] = useState<ProjectOption[]>([]);
  const [visibleActivities, setVisibleActivities] = useState<ActivityOption[]>([]);
  const [selectableActivities, setSelectableActivities] = useState<ActivityOption[]>([]);
  const activities = useMemo(() => mergeActivityOptions(visibleActivities, selectableActivities), [visibleActivities, selectableActivities]);
  const allowedActivityIds = useMemo(() => new Set(selectableActivities.map(a => a.id)), [selectableActivities]);
  const { data: objectActivityIds } = useQuery({ queryKey: ['object-activity-ids'], queryFn: fetchObjectActivityIds });
  const canUseActivity = (activityId: string, projectId: string | null) => allowedActivityIds.has(activityId)
    && (!projectMetadata.find(p => p.id === projectId)?.is_object_project || Boolean(objectActivityIds?.has(activityId)));
  const [absenceReasons, setAbsenceReasons] = useState<AbsenceOption[]>([]);
  const [timeTypes, setTimeTypes] = useState<TimeTypeOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addDate, setAddDate] = useState<string>('');
  const [addIsAbsence, setAddIsAbsence] = useState(false);
  const [addProjectId, setAddProjectId] = useState<string>('');
  const [addActivityId, setAddActivityId] = useState<string>('');
  const [addAbsenceId, setAddAbsenceId] = useState<string>('');
  const [addHours, setAddHours] = useState<string>('8');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    (async () => {
      const [{ data: profs }, { data: projData }, { data: metadata }, { data: actData }, { data: absData }, { data: ttData }] = await Promise.all([
        supabase.from('profiles').select('id, full_name, email').order('full_name'),
        supabase.from('active_projects').select('id, name, is_object_project').order('name'),
        supabase.from('projects').select('id, name, is_object_project').order('name'),
        supabase.from('activities').select('id, name').order('name'),
        supabase.from('absence_reasons').select('id, name').eq('active', true).order('name'),
        supabase.from('time_types').select('id, code, billable').eq('active', true),
      ]);
      setUsers((profs ?? []) as UserOption[]);
      setProjects((projData ?? []) as ProjectOption[]);
      setProjectMetadata(metadata ?? []);
      setVisibleActivities(actData ?? []);
      setAbsenceReasons((absData ?? []) as AbsenceOption[]);
      setTimeTypes((ttData ?? []) as TimeTypeOption[]);
    })();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setSelectableActivities([]);
    setAddActivityId('');
    if (selectedUserId) {
      fetchSelectableActivities(selectedUserId).then(data => {
        if (!cancelled) setSelectableActivities(data);
      }).catch((error: unknown) => {
        if (!cancelled) toast({ title: 'Fel', description: error instanceof Error ? error.message : 'Kunde inte hämta aktiviteter.', variant: 'destructive' });
      });
    }
    return () => { cancelled = true; };
  }, [selectedUserId, toast]);

  useEffect(() => {
    if (!selectedUserId) {
      setEntries([]);
      return;
    }
    void loadEntries();
  }, [selectedUserId, weekStart]);

  async function loadEntries() {
    setLoading(true);
    const ws = fmt(weekStart);
    const we = fmt(endOfWeek(weekStart, { weekStartsOn: 1 }));
    const { data, error } = await supabase
      .from('time_entries')
      .select('id, entry_date, hours, status, is_absence, description, project_id, activity_id, absence_reason_id, time_type')
      .eq('user_id', selectedUserId)
      .gte('entry_date', ws)
      .lte('entry_date', we)
      .order('entry_date');
    setLoading(false);
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    setEntries((data ?? []) as Entry[]);
  }

  const weekStatuses = useMemo(() => {
    const s = new Set<string>();
    entries.forEach(e => s.add(e.status));
    return Array.from(s);
  }, [entries]);

  // A line manager adjusts for the organizations they approve for, never their own time report.
  const selectableUsers = isAdmin ? users : users.filter(u => u.id !== user?.id);

  const hasApproved = entries.some(e => e.status === 'approved');
  const hasSubmitted = entries.some(e => e.status === 'submitted');

  async function unlockApproved() {
    const ids = entries.filter(e => e.status === 'approved').map(e => e.id);
    if (ids.length === 0) return;
    const { error } = await supabase
      .from('time_entries')
      .update({ status: 'draft', reviewed_at: null, reviewed_by: null })
      .in('id', ids);
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Upplåst', description: `${ids.length} godkända poster är upplåsta för redigering.` });
    void loadEntries();
  }

  async function returnToUser() {
    const ids = entries.filter(e => e.status === 'submitted').map(e => e.id);
    if (ids.length === 0) return;
    const { error } = await supabase
      .from('time_entries')
      .update({ status: 'returned', reviewed_by: user!.id, reviewed_at: new Date().toISOString() })
      .in('id', ids);
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Återöppnad', description: 'Veckan är återöppnad för användaren.' });
    void loadEntries();
  }

  async function updateEntry(entry: Entry, patch: Record<string, unknown>) {
    setSavingId(entry.id);
    const { error } = await supabase.from('time_entries').update(patch as never).eq('id', entry.id);
    setSavingId(null);
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    setEntries(prev => prev.map(e => (e.id === entry.id ? { ...e, ...patch } as Entry : e)));
  }

  async function deleteEntry(entry: Entry) {
    if (!window.confirm('Ta bort denna post?')) return;
    const { error } = await supabase.from('time_entries').delete().eq('id', entry.id);
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    setEntries(prev => prev.filter(e => e.id !== entry.id));
  }

  function openAddDialog() {
    setAddDate(fmt(weekStart));
    setAddIsAbsence(false);
    setAddProjectId('');
    setAddActivityId('');
    setAddAbsenceId('');
    setAddHours('8');
    setAddOpen(true);
  }

  async function addEntry() {
    if (!selectedUserId) return;
    const hours = Number(addHours.replace(',', '.'));
    if (Number.isNaN(hours) || hours <= 0) {
      toast({ title: 'Ogiltiga timmar', description: 'Ange ett positivt antal timmar.', variant: 'destructive' });
      return;
    }
    if (!addDate) {
      toast({ title: 'Datum saknas', description: 'Välj datum för posten.', variant: 'destructive' });
      return;
    }
    if (addIsAbsence) {
      if (!addAbsenceId) {
        toast({ title: 'Frånvaroorsak saknas', variant: 'destructive' });
        return;
      }
    } else if (!addProjectId || !addActivityId) {
      toast({ title: 'Projekt och aktivitet krävs', variant: 'destructive' });
      return;
    }
    setAdding(true);
    const normalMatches = timeTypes.filter(t => t.code === 'normal');
    const defaultTimeTypeId = addIsAbsence
      ? null
      : ((normalMatches.find(t => t.billable) ?? normalMatches[0])?.id ?? null);
    const payload = {
      user_id: selectedUserId,
      entry_date: addDate,
      hours,
      is_absence: addIsAbsence,
      project_id: addIsAbsence ? null : addProjectId,
      activity_id: addIsAbsence ? null : addActivityId,
      absence_reason_id: addIsAbsence ? addAbsenceId : null,
      status: 'draft' as const,
      time_type: 'normal' as const,
      time_type_id: defaultTimeTypeId,
    };
    const { error } = await supabase.from('time_entries').insert(payload as never);
    setAdding(false);
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Post tillagd' });
    setAddOpen(false);
    void loadEntries();
  }

  return (
    <ProtectedPage requireManagerOrAdmin>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Justera tidrapport</h1>
          <p className="text-muted-foreground">
            {isAdmin
              ? 'Lås upp, återöppna och redigera en användares vecka.'
              : 'Lås upp, återöppna och redigera en vecka för medarbetare i de organisationer du godkänner för.'}
          </p>
        </div>

          <Card>
            <CardHeader>
              <CardTitle>Välj användare och vecka</CardTitle>
              <CardDescription>Alla ändringar loggas i historiken.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex-1 min-w-[220px]">
                <Label className="mb-2 block">Användare</Label>
                <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Välj användare" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    {selectableUsers.map(u => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.full_name ?? u.email} <span className="text-muted-foreground">({u.email})</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end gap-2">
                <Button variant="outline" size="icon" onClick={() => setWeekStart(addWeeks(weekStart, -1))}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="gap-2">
                      <CalendarIcon className="h-4 w-4" />
                      Vecka {format(weekStart, 'w', { locale: sv })} · {format(weekStart, 'd MMM', { locale: sv })}–
                      {format(endOfWeek(weekStart, { weekStartsOn: 1 }), 'd MMM yyyy', { locale: sv })}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 bg-popover z-50" align="start">
                    <Calendar
                      mode="single"
                      selected={weekStart}
                      weekStartsOn={1}
                      onSelect={d => d && setWeekStart(startOfWeek(d, { weekStartsOn: 1 }))}
                    />
                  </PopoverContent>
                </Popover>
                <Button variant="outline" size="icon" onClick={() => setWeekStart(addWeeks(weekStart, 1))}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {selectedUserId && (
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Veckans poster</CardTitle>
                  <CardDescription className="flex flex-wrap items-center gap-2">
                    {weekStatuses.length > 0
                      ? weekStatuses.map(s => <StatusBadge key={s} status={s} />)
                      : 'Inga poster.'}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="default" className="gap-2" onClick={openAddDialog}>
                    <Plus className="h-4 w-4" /> Lägg till rad
                  </Button>
                  {hasApproved && (
                    <Button variant="outline" className="gap-2" onClick={unlockApproved}>
                      <Unlock className="h-4 w-4" /> Lås upp godkända
                    </Button>
                  )}
                  {hasSubmitted && (
                    <Button variant="outline" className="gap-2" onClick={returnToUser}>
                      <Undo2 className="h-4 w-4" /> Skicka tillbaka till användaren
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : entries.length === 0 ? (
                  <p className="text-muted-foreground py-4">Inga poster för vald vecka.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Datum</TableHead>
                          <TableHead>Typ</TableHead>
                          <TableHead>Projekt / Frånvaro</TableHead>
                          <TableHead>Aktivitet</TableHead>
                          <TableHead className="w-28">Timmar</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="w-20"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {entries.map(e => {
                          const locked = e.status === 'approved';
                          return (
                            <TableRow key={e.id}>
                              <TableCell className="whitespace-nowrap">
                                {format(new Date(e.entry_date + 'T00:00:00'), 'EEE d MMM', { locale: sv })}
                              </TableCell>
                              <TableCell>{e.is_absence ? 'Frånvaro' : 'Arbete'}</TableCell>
                              <TableCell>
                                {e.is_absence ? (
                                  <Select
                                    value={e.absence_reason_id ?? ''}
                                    disabled={locked}
                                    onValueChange={v => updateEntry(e, { absence_reason_id: v })}
                                  >
                                    <SelectTrigger className="h-9 min-w-[180px]">
                                      <SelectValue placeholder="Välj orsak" />
                                    </SelectTrigger>
                                    <SelectContent className="bg-popover z-50">
                                      {absenceReasons.map(a => (
                                        <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                ) : (
                                  <Select
                                    value={e.project_id ?? ''}
                                    disabled={locked}
                                    onValueChange={v => updateEntry(e, { project_id: v })}
                                  >
                                    <SelectTrigger className="h-9 min-w-[200px]">
                                      <SelectValue placeholder="Välj projekt" />
                                    </SelectTrigger>
                                    <SelectContent className="bg-popover z-50">
                                      {projectMetadata.filter(p => p.id === e.project_id || projects.some(active => active.id === p.id)).map(p => (
                                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}
                              </TableCell>
                              <TableCell>
                                {e.is_absence ? (
                                  <span className="text-muted-foreground">–</span>
                                ) : (
                                  <Select
                                    value={e.activity_id ?? ''}
                                    disabled={locked}
                                    onValueChange={v => updateEntry(e, { activity_id: v })}
                                  >
                                    <SelectTrigger className="h-9 min-w-[180px]">
                                      <SelectValue placeholder="Välj aktivitet" />
                                    </SelectTrigger>
                                    <SelectContent className="bg-popover z-50">
                                      {activities.filter(a => canUseActivity(a.id, e.project_id) || a.id === e.activity_id).map(a => (
                                        <SelectItem key={a.id} value={a.id} disabled={!canUseActivity(a.id, e.project_id)}>{a.name}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}
                              </TableCell>
                              <TableCell>
                                <Input
                                  type="number"
                                  step="0.25"
                                  min="0"
                                  defaultValue={e.hours}
                                  disabled={locked}
                                  onBlur={ev => {
                                    const v = Number(ev.currentTarget.value.replace(',', '.'));
                                    if (!Number.isNaN(v) && v !== e.hours) {
                                      void updateEntry(e, { hours: v });
                                    }
                                  }}
                                  className="h-9 w-24"
                                />
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <StatusBadge status={e.status} />
                                  {savingId === e.id && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
                                </div>
                              </TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => deleteEntry(e)}
                                  disabled={locked}
                                  title="Ta bort post"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
          </Card>
        )}

        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogContent className="bg-background">
            <DialogHeader>
              <DialogTitle>Lägg till rad</DialogTitle>
              <DialogDescription>Skapa en ny tidpost för vald användare.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="add-absence" className="cursor-pointer">Frånvaro</Label>
                <Switch id="add-absence" checked={addIsAbsence} onCheckedChange={setAddIsAbsence} />
              </div>
              <div>
                <Label className="mb-2 block">Datum</Label>
                <Input type="date" value={addDate} onChange={ev => setAddDate(ev.currentTarget.value)} />
              </div>
              {addIsAbsence ? (
                <div>
                  <Label className="mb-2 block">Frånvaroorsak</Label>
                  <Select value={addAbsenceId} onValueChange={setAddAbsenceId}>
                    <SelectTrigger><SelectValue placeholder="Välj frånvaroorsak" /></SelectTrigger>
                    <SelectContent className="bg-popover z-50">
                      {absenceReasons.map(a => (
                        <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <>
                  <div>
                    <Label className="mb-2 block">Projekt</Label>
                    <Select value={addProjectId} onValueChange={value => { setAddProjectId(value); if (!canUseActivity(addActivityId, value)) setAddActivityId(''); }}>
                      <SelectTrigger><SelectValue placeholder="Välj projekt" /></SelectTrigger>
                      <SelectContent className="bg-popover z-50">
                        {projects.map(p => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="mb-2 block">Aktivitet</Label>
                    <Select value={addActivityId} onValueChange={setAddActivityId}>
                      <SelectTrigger><SelectValue placeholder="Välj aktivitet" /></SelectTrigger>
                      <SelectContent className="bg-popover z-50">
                        {activities.filter(a => canUseActivity(a.id, addProjectId)).map(a => (
                          <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
              <div>
                <Label className="mb-2 block">Timmar</Label>
                <Input
                  type="number"
                  step="0.25"
                  min="0"
                  value={addHours}
                  onChange={ev => setAddHours(ev.currentTarget.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAddOpen(false)} disabled={adding}>Avbryt</Button>
              <Button onClick={addEntry} disabled={adding} className="gap-2">
                {adding && <Loader2 className="h-4 w-4 animate-spin" />}
                Lägg till
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedPage>
  );
}
