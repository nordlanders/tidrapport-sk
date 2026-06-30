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
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { sv } from 'date-fns/locale';
import { Loader2, RefreshCcw } from 'lucide-react';

interface HistoryRow {
  id: string;
  time_entry_id: string | null;
  entry_owner_id: string;
  changed_by: string | null;
  action: 'insert' | 'update' | 'delete';
  entry_date: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  changed_fields: string[] | null;
  created_at: string;
}

interface UserOption { id: string; full_name: string | null; email: string }

const ACTION_LABEL: Record<HistoryRow['action'], string> = {
  insert: 'Skapad',
  update: 'Ändrad',
  delete: 'Borttagen',
};

const FIELD_LABEL: Record<string, string> = {
  hours: 'Timmar',
  status: 'Status',
  project_id: 'Projekt',
  activity_id: 'Aktivitet',
  absence_reason_id: 'Frånvaroorsak',
  is_absence: 'Frånvaro',
  time_type: 'Tidstyp',
  description: 'Beskrivning',
  entry_date: 'Datum',
  start_time: 'Starttid',
  end_time: 'Sluttid',
};

function formatValue(field: string, value: unknown, lookup: Record<string, string>): string {
  if (value === null || value === undefined || value === '') return '—';
  if (field === 'project_id' || field === 'activity_id' || field === 'absence_reason_id') {
    return lookup[String(value)] ?? String(value);
  }
  if (field === 'is_absence') return value ? 'Ja' : 'Nej';
  return String(value);
}

function projectName(data: Record<string, unknown> | null, lookup: Record<string, string>): string {
  if (!data) return '—';
  const name = data.project_name;
  if (typeof name === 'string' && name.trim() !== '') return name;
  const id = data.project_id;
  if (id === null || id === undefined || id === '') return '—';
  return lookup[String(id)] ?? 'Borttaget projekt';
}

function activityName(data: Record<string, unknown> | null, lookup: Record<string, string>): string {
  if (!data) return '—';
  const name = data.activity_name;
  if (typeof name === 'string' && name.trim() !== '') return name;
  const id = data.activity_id;
  if (id === null || id === undefined || id === '') return '—';
  return lookup[String(id)] ?? 'Borttagen aktivitet';
}

function absenceReason(data: Record<string, unknown> | null, lookup: Record<string, string>): string {
  if (!data) return '—';
  return formatValue('absence_reason_id', data.absence_reason_id, lookup);
}

function changedFieldValue(
  field: string,
  data: Record<string, unknown> | null,
  lookup: Record<string, string>
): string {
  if (!data) return '—';
  if (field === 'project_id') return projectName(data, lookup);
  if (field === 'activity_id') return activityName(data, lookup);
  return formatValue(field, data[field], lookup);
}

export default function AdminHistoryPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [filterUserId, setFilterUserId] = useState<string>('all');
  const [filterAction, setFilterAction] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [lookup, setLookup] = useState<Record<string, string>>({});
  const [lookupReady, setLookupReady] = useState(false);

  useEffect(() => {
    void loadAll();
  }, []);

  useEffect(() => {
    if (!lookupReady) return;
    void loadHistory();
  }, [filterUserId, filterAction, lookupReady]);

  async function loadAll() {
    const [{ data: profs }, { data: projData }, { data: actData }, { data: absData }] = await Promise.all([
      supabase.from('profiles').select('id, full_name, email').order('full_name'),
      supabase.from('projects').select('id, name'),
      supabase.from('activities').select('id, name'),
      supabase.from('absence_reasons').select('id, name'),
    ]);
    setUsers((profs ?? []) as UserOption[]);
    const map: Record<string, string> = {};
    (profs ?? []).forEach((p: UserOption) => { map[p.id] = p.full_name ?? p.email; });
    (projData ?? []).forEach((p: { id: string; name: string }) => { map[p.id] = p.name; });
    (actData ?? []).forEach((a: { id: string; name: string }) => { map[a.id] = a.name; });
    (absData ?? []).forEach((a: { id: string; name: string }) => { map[a.id] = a.name; });
    setLookup(map);
    setLookupReady(true);
  }

  async function loadHistory() {
    setLoading(true);
    let query = supabase
      .from('time_entry_history')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);
    if (filterUserId !== 'all') query = query.eq('entry_owner_id', filterUserId);
    if (filterAction !== 'all') query = query.eq('action', filterAction);
    const { data, error } = await query;
    setLoading(false);
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    setRows((data ?? []) as HistoryRow[]);
  }

  const userLabel = useMemo(() => {
    const m: Record<string, string> = {};
    users.forEach(u => { m[u.id] = u.full_name ?? u.email; });
    return m;
  }, [users]);

  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6">
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-3xl font-bold">Historik</h1>
              <p className="text-muted-foreground">Alla ändringar i tidrapporter (senaste 500).</p>
            </div>
            <Button variant="outline" className="gap-2" onClick={loadHistory}>
              <RefreshCcw className="h-4 w-4" /> Uppdatera
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Filter</CardTitle>
              <CardDescription>Filtrera på användare och händelsetyp.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 sm:flex-row">
              <div className="flex-1 min-w-[220px]">
                <Label className="mb-2 block">Användare</Label>
                <Select value={filterUserId} onValueChange={setFilterUserId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    <SelectItem value="all">Alla användare</SelectItem>
                    {users.map(u => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.full_name ?? u.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1 min-w-[180px]">
                <Label className="mb-2 block">Händelse</Label>
                <Select value={filterAction} onValueChange={setFilterAction}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    <SelectItem value="all">Alla</SelectItem>
                    <SelectItem value="insert">Skapad</SelectItem>
                    <SelectItem value="update">Ändrad</SelectItem>
                    <SelectItem value="delete">Borttagen</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Händelser</CardTitle>
              <CardDescription>{rows.length} poster</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : rows.length === 0 ? (
                <p className="text-muted-foreground py-4">Inga händelser.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="whitespace-nowrap">Tidpunkt</TableHead>
                        <TableHead>Användare</TableHead>
                        <TableHead>Datum</TableHead>
                        <TableHead>Händelse</TableHead>
                        <TableHead>Av</TableHead>
                        <TableHead>Detaljer</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map(r => {
                        const ownerName = userLabel[r.entry_owner_id] ?? r.entry_owner_id;
                        const changedByName = r.changed_by ? (userLabel[r.changed_by] ?? r.changed_by) : 'System';
                        const isSelf = r.changed_by === r.entry_owner_id;
                        return (
                          <TableRow key={r.id}>
                            <TableCell className="whitespace-nowrap text-xs">
                              {format(new Date(r.created_at), 'yyyy-MM-dd HH:mm:ss')}
                            </TableCell>
                            <TableCell className="whitespace-nowrap">{ownerName}</TableCell>
                            <TableCell className="whitespace-nowrap">
                              {r.entry_date ? format(new Date(r.entry_date + 'T00:00:00'), 'yyyy-MM-dd') : '—'}
                            </TableCell>
                            <TableCell>
                              <Badge variant={r.action === 'delete' ? 'destructive' : 'secondary'}>
                                {ACTION_LABEL[r.action]}
                              </Badge>
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              {changedByName}
                              {!isSelf && r.changed_by && (
                                <Badge variant="outline" className="ml-2 text-xs">Admin</Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              {r.action === 'insert' && r.new_data && (
                                <div className="text-xs space-y-0.5">
                                  <div className="text-muted-foreground">
                                    {formatValue('hours', r.new_data.hours, lookup)} h
                                  </div>
                                  {r.new_data.is_absence ? (
                                    <div>Frånvaro: {absenceReason(r.new_data, lookup)}</div>
                                  ) : (
                                    <>
                                      <div>Projekt: {projectName(r.new_data, lookup)}</div>
                                      <div>Aktivitet: {activityName(r.new_data, lookup)}</div>
                                    </>
                                  )}
                                </div>
                              )}
                              {r.action === 'delete' && r.old_data && (
                                <div className="text-xs space-y-0.5">
                                  <div className="text-muted-foreground">
                                    {formatValue('hours', r.old_data.hours, lookup)} h
                                  </div>
                                  {r.old_data.is_absence ? (
                                    <div>Frånvaro: {absenceReason(r.old_data, lookup)}</div>
                                  ) : (
                                    <>
                                      <div>Projekt: {projectName(r.old_data, lookup)}</div>
                                      <div>Aktivitet: {activityName(r.old_data, lookup)}</div>
                                    </>
                                  )}
                                </div>
                              )}
                              {r.action === 'update' && r.changed_fields && r.changed_fields.length > 0 && (
                                <div className="text-xs space-y-1">
                                  <div className="text-muted-foreground space-y-0.5">
                                    <div>Projekt: {projectName(r.new_data, lookup)}</div>
                                    <div>Aktivitet: {activityName(r.new_data, lookup)}</div>
                                  </div>
                                  <ul className="space-y-1">
                                    {r.changed_fields.map(f => (
                                      <li key={f}>
                                        <span className="font-medium">{FIELD_LABEL[f] ?? f}:</span>{' '}
                                        <span className="text-muted-foreground">
                                          {changedFieldValue(f, r.old_data, lookup)}
                                        </span>
                                        {' → '}
                                        <span>{changedFieldValue(f, r.new_data, lookup)}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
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
      </div>
    </ProtectedPage>
  );
}
