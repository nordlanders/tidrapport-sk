import { Link } from 'react-router-dom';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useTimeEntryRefresh } from '@/hooks/use-pending-approvals';
import { formatNumber } from '@/lib/format-number';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle
} from '@/components/ui/dialog';
import { Loader2, FileCheck, Check, Undo2, RotateCcw } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { format, parseISO, startOfWeek, addDays, getISOWeek, getISOWeekYear } from 'date-fns';
import { sv } from 'date-fns/locale';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { fetchReviewableEntries } from '@/lib/time-entries-service';
import { fetchAdjustableUserIds } from '@/lib/time-adjustment-service';
import { processReturnedEmailNotifications } from '@/lib/email-notification-service';
import { isNonWorkingDay } from '@/lib/swedishHolidays';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/design-system/sundsvall-design-system-e0288b';
import { chunk, entryIdsForSelectedWeeks, filterWeeksByUser, pruneSelection, weekGroupKey } from '@/lib/bulk-approval';

interface Entry {
  id: string;
  entry_date: string;
  hours: number;
  description: string | null;
  status: string;
  user_id: string;
  project_id: string | null;
  activity_id: string | null;
  absence_reason_id: string | null;
  is_absence: boolean;
  project: { name: string; customer: { name: string } | null } | null;
  activity: { name: string } | null;
  absence_reason: { name: string } | null;
}

interface UserInfo { full_name: string | null; email: string }

function fmtDate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function weekKeyFromDate(dateStr: string) {
  const d = parseISO(dateStr);
  const ws = startOfWeek(d, { weekStartsOn: 1 });
  return fmtDate(ws);
}

export default function ApprovalsPage() {
  const { user, isApprover, isLineManager, isAdmin, deputyFor } = useAuth();
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState<'submitted' | 'approved'>('submitted');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [profilesById, setProfilesById] = useState<Record<string, UserInfo>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [returnDialog, setReturnDialog] = useState<{ userId: string; weekStart: string } | null>(null);
  const [returnComment, setReturnComment] = useState('');
  const [editing, setEditing] = useState<Record<string, string>>({});
  const requestGeneration = useRef(0);
  const [selectedWeeks, setSelectedWeeks] = useState<Set<string>>(new Set());
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [adjustableUserIds, setAdjustableUserIds] = useState<Set<string>>(new Set());
  const refreshPaused = !!busy || !!returnDialog || bulkConfirmOpen || bulkBusy || Object.keys(editing).length > 0;

  useLayoutEffect(() => {
    requestGeneration.current += 1;
    if (refreshPaused) setLoading(false);
    return () => { requestGeneration.current += 1; };
  }, [statusFilter, busy, returnDialog, editing, refreshPaused]);

  useEffect(() => { setSelectedWeeks(new Set()); load(); }, [statusFilter]);
  useTimeEntryRefresh(user?.id, !refreshPaused, () => { void load(true); });

  async function load(background = false) {
    if (background && refreshPaused) return;
    const generation = ++requestGeneration.current;
    if (!background) setLoading(true);
    let rows: Entry[];
    try {
      rows = await fetchReviewableEntries(statusFilter);
    } catch (error) {
      if (generation !== requestGeneration.current) return;
      toast({ title: 'Kunde inte hämta tidrapporter', description: error instanceof Error ? error.message : 'Försök igen genom att ladda om sidan.', variant: 'destructive' });
      if (!background) setEntries([]);
      setLoading(false);
      return;
    }
    if (generation !== requestGeneration.current) return;
    const userIds = Array.from(new Set(rows.map(r => r.user_id)));
    const profiles: Record<string, UserInfo> = {};
    for (const batch of chunk(userIds, 100)) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', batch);
      for (const p of profs ?? []) profiles[p.id] = { full_name: p.full_name, email: p.email };
    }
    if (generation !== requestGeneration.current) return;
    setProfilesById(profiles);
    setEntries(rows);
    if (!background) setEditing({});
    setLoading(false);
  }

  // Reviewing never includes changing hours; only administrators and line managers (own scope) get an editable field.
  const userId = user?.id;
  const ownerKey = useMemo(() => Array.from(new Set(entries.map(e => e.user_id))).sort().join(','), [entries]);
  useEffect(() => {
    if (!userId || !ownerKey) return;
    let cancelled = false;
    fetchAdjustableUserIds({ userId, isAdmin, isLineManager }, ownerKey.split(','))
      .then(ids => { if (!cancelled) setAdjustableUserIds(ids); })
      .catch(() => { if (!cancelled) setAdjustableUserIds(new Set()); });
    return () => { cancelled = true; };
  }, [userId, isAdmin, isLineManager, ownerKey]);

  // Group by user + ISO-week (week starts on Monday)
  const groups = useMemo(() => {
    const map = new Map<string, { userId: string; weekStart: string; items: Entry[] }>();
    for (const e of entries) {
      const wk = weekKeyFromDate(e.entry_date);
      const k = `${e.user_id}::${wk}`;
      if (!map.has(k)) map.set(k, { userId: e.user_id, weekStart: wk, items: [] });
      map.get(k)!.items.push(e);
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.weekStart !== b.weekStart) return a.weekStart.localeCompare(b.weekStart);
      const an = profilesById[a.userId]?.full_name || profilesById[a.userId]?.email || '';
      const bn = profilesById[b.userId]?.full_name || profilesById[b.userId]?.email || '';
      return an.localeCompare(bn);
    });
  }, [entries, profilesById]);

  // Only weeks still waiting can stay selected, so a week handled elsewhere is never approved by mistake.
  // Weeks hidden by the user search are never selected either, so "approve selected" matches what is on screen.
  const visibleGroups = useMemo(() => filterWeeksByUser(groups, profilesById, userSearch), [groups, profilesById, userSearch]);
  const selection = useMemo(() => pruneSelection(visibleGroups, selectedWeeks), [visibleGroups, selectedWeeks]);
  const allSelected = visibleGroups.length > 0 && selection.size === visibleGroups.length;

  function toggleWeek(key: string, checked: boolean) {
    const next = new Set(selection);
    if (checked) next.add(key); else next.delete(key);
    setSelectedWeeks(next);
  }

  async function approveSelected() {
    const approvedGroups = visibleGroups.filter(g => selection.has(weekGroupKey(g)));
    const ids = entryIdsForSelectedWeeks(visibleGroups, selection);
    if (ids.length === 0) { setBulkConfirmOpen(false); return; }
    requestGeneration.current += 1;
    setBulkBusy(true);
    const done: string[] = [];
    let failure: string | null = null;
    for (const batch of chunk(ids, 100)) {
      const { data, error } = await supabase
        .from('time_entries')
        .update({ status: 'approved', reviewed_by: user!.id, reviewed_at: new Date().toISOString() })
        .in('id', batch)
        .eq('status', 'submitted')
        .select('id');
      if (error) { failure = error.message; break; }
      done.push(...(data ?? []).map(row => row.id));
    }
    if (!failure && done.length < ids.length) failure = 'Några poster hade redan hanterats eller ligger utanför din behörighet.';
    setBulkBusy(false);
    setBulkConfirmOpen(false);
    setEntries(prev => prev.filter(e => !done.includes(e.id)));
    setSelectedWeeks(new Set());
    if (failure) {
      toast({ title: 'Alla veckor kunde inte godkännas', description: `${done.length} av ${ids.length} poster godkändes. ${failure}`, variant: 'destructive' });
      void load();
      return;
    }
    toast({ title: 'Valda veckor godkända', description: `${approvedGroups.length} ${approvedGroups.length === 1 ? 'vecka' : 'veckor'} med ${done.length} poster godkända.` });
  }

  async function saveHours(entry: Entry, raw: string) {
    const val = raw.trim().replace(',', '.');
    const num = val === '' ? 0 : Number(val);
    if (Number.isNaN(num) || num < 0 || num > 16) {
      toast({ title: 'Ogiltigt värde', description: '0–16 timmar tillåtet.', variant: 'destructive' });
      return;
    }
    if (Number(entry.hours) === num) return;
    requestGeneration.current += 1;
    if (num === 0) {
      const { error } = await supabase.from('time_entries').delete().eq('id', entry.id);
      if (error) {
        toast({ title: 'Fel', description: error.message, variant: 'destructive' });
        return;
      }
      setEntries(prev => prev.filter(e => e.id !== entry.id));
    } else {
      const { error } = await supabase.from('time_entries').update({ hours: num }).eq('id', entry.id);
      if (error) {
        toast({ title: 'Fel', description: error.message, variant: 'destructive' });
        return;
      }
      setEntries(prev => prev.map(e => e.id === entry.id ? { ...e, hours: num } : e));
    }
  }

  async function approveWeek(userId: string, weekStart: string) {
    const ids = entries
      .filter(e => e.user_id === userId && weekKeyFromDate(e.entry_date) === weekStart)
      .map(e => e.id);
    if (ids.length === 0) return;
    requestGeneration.current += 1;
    setBusy(`${userId}::${weekStart}`);
    const { data: approved, error } = await supabase
      .from('time_entries')
      .update({ status: 'approved', reviewed_by: user!.id, reviewed_at: new Date().toISOString() })
      .in('id', ids)
      .eq('status', 'submitted')
      .select('id');
    setBusy(null);
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    const approvedIds = (approved ?? []).map(row => row.id);
    setEntries(prev => prev.filter(e => !approvedIds.includes(e.id)));
    if (approvedIds.length < ids.length) {
      toast({ title: 'Veckan kunde inte godkännas helt', description: `${approvedIds.length} av ${ids.length} poster godkändes. Övriga hade redan hanterats eller ligger utanför din behörighet.`, variant: 'destructive' });
      void load();
      return;
    }
    toast({ title: 'Vecka godkänd', description: `${ids.length} poster godkända.` });
  }

  async function recallApproval(userId: string, weekStart: string) {
    const ids = entries
      .filter(e => e.user_id === userId && weekKeyFromDate(e.entry_date) === weekStart)
      .map(e => e.id);
    if (ids.length === 0) return;
    if (!window.confirm('Återkalla godkännandet? Veckan får status "Inskickad" igen så att den kan granskas eller skickas tillbaka.')) return;
    requestGeneration.current += 1;
    setBusy(`${userId}::${weekStart}`);
    const { error } = await supabase
      .from('time_entries')
      .update({ status: 'submitted', reviewed_by: null, reviewed_at: null })
      .in('id', ids);
    setBusy(null);
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Godkännande återkallat', description: `${ids.length} poster återställda till Inskickad.` });
    setEntries(prev => prev.filter(e => !ids.includes(e.id)));
  }

  async function returnWeek() {
    if (!returnDialog) return;
    const { userId, weekStart } = returnDialog;
    const items = entries.filter(e => e.user_id === userId && weekKeyFromDate(e.entry_date) === weekStart);
    const ids = items.map(e => e.id);
    if (ids.length === 0) { setReturnDialog(null); return; }
    requestGeneration.current += 1;
    setBusy(`${userId}::${weekStart}`);
    const { error } = await supabase
      .from('time_entries')
      .update({ status: 'returned', reviewed_by: user!.id, reviewed_at: new Date().toISOString() })
      .in('id', ids);
    if (error) {
      setBusy(null);
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    if (returnComment.trim()) {
      // Attach the comment to every returned entry
      await supabase.from('timesheet_comments').insert(
        ids.map(id => ({ time_entry_id: id, author_id: user!.id, comment: returnComment.trim() }))
      );
    }
    let emailWarning = '';
    try {
      const email = await processReturnedEmailNotifications();
      if (email.failed > 0) emailWarning = ' E-postmeddelandet kunde inte skickas. Det ligger kvar i kön för ett nytt försök.';
    } catch {
      emailWarning = ' E-postmeddelandet kunde inte skickas. Det ligger kvar i kön för ett nytt försök.';
    }
    setBusy(null);
    toast({ title: 'Vecka återsänd', description: `${ids.length} poster återsända.${emailWarning}` });
    setReturnDialog(null);
    setReturnComment('');
    setEntries(prev => prev.filter(e => !ids.includes(e.id)));
  }

  return (
    <ProtectedPage requireApproverOrAdmin>
      <div className="space-y-6 fade-in">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold">Godkännanden</h1>
            <p className="text-muted-foreground mt-1">Granska inskickade veckor eller hantera redan godkända – återkalla{isAdmin || isLineManager ? ', redigera timmar' : ''} och skicka tillbaka.</p>
          </div>
          {(isAdmin || isApprover || isLineManager) && (
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline"><Link to="/admin/employees">Mina anställda</Link></Button>
              <Button asChild variant="outline"><Link to="/admin/deputies">Hantera vikarier</Link></Button>
            </div>
          )}
        </div>

        {deputyFor.length > 0 && (
          <div role="note" className="flex flex-col gap-1 rounded-lg border bg-card p-4">
            <p className="font-semibold">Du granskar tidrapporter som vikarie</p>
            <ul className="flex flex-col gap-1">
              {deputyFor.map((assignment) => (
                <li key={`${assignment.delegatorId}-${assignment.endsOn}`}>
                  För {assignment.delegatorName}, till och med {assignment.endsOn}.
                </li>
              ))}
            </ul>
            <p className="text-small text-dark-secondary">Dina egna veckor godkänns av någon annan.</p>
          </div>
        )}

        <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as 'submitted' | 'approved')}>
          <TabsList>
            <TabsTrigger value="submitted">Väntande</TabsTrigger>
            <TabsTrigger value="approved">Godkända</TabsTrigger>
          </TabsList>
        </Tabs>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : groups.length === 0 ? (
          <Card>
            <CardContent className="text-center py-16 text-muted-foreground">
              {statusFilter === 'submitted' ? 'Inga väntande godkännanden. 🎉' : 'Inga godkända veckor att visa.'}
            </CardContent>
          </Card>
        ) : (
          <>
          <div className="space-y-2 max-w-md">
            <label className="sk-form-label font-normal" htmlFor="approval-user-search">Sök användare</label>
            <input
              className="sk-form-input sk-form-input-md w-full"
              id="approval-user-search"
              type="search"
              placeholder="Namn eller e-post"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
            {userSearch.trim() !== '' && (
              <p className="text-small text-dark-secondary" role="status">
                Visar {visibleGroups.length} av {groups.length} {groups.length === 1 ? 'vecka' : 'veckor'}
              </p>
            )}
          </div>
          {visibleGroups.length === 0 && (
            <Card>
              <CardContent className="text-center py-16 text-muted-foreground">
                Ingen användare matchar sökningen.
              </CardContent>
            </Card>
          )}
          {statusFilter === 'submitted' && visibleGroups.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={(v) => setSelectedWeeks(v ? new Set(visibleGroups.map(weekGroupKey)) : new Set())}
                />
                <span>Markera alla ({visibleGroups.length})</span>
              </label>
              <Button onClick={() => setBulkConfirmOpen(true)} disabled={selection.size === 0 || bulkBusy || !!busy} className="gap-1">
                <Check className="h-4 w-4" /> Godkänn valda ({selection.size})
              </Button>
            </div>
          )}
          {visibleGroups.map(group => {
            const ws = parseISO(group.weekStart);
            const days = Array.from({ length: 7 }).map((_, i) => addDays(ws, i));
            const isoWeek = getISOWeek(ws);
            const isoYear = getISOWeekYear(ws);
            const profile = profilesById[group.userId];

            // Build rows: one per (project/activity/absence_reason/is_absence)
            const rowMap = new Map<string, {
              key: string;
              label: string;
              sublabel?: string;
              is_absence: boolean;
              cells: Record<string, Entry | undefined>;
            }>();
            for (const e of group.items) {
              const key = e.is_absence
                ? `abs::${e.absence_reason_id}`
                : `proj::${e.project_id}::${e.activity_id}`;
              if (!rowMap.has(key)) {
                rowMap.set(key, {
                  key,
                  label: e.is_absence
                    ? (e.absence_reason?.name ?? 'Frånvaro')
                    : (e.project?.name ?? 'Projekt'),
                  sublabel: e.is_absence
                    ? undefined
                    : [e.project?.customer?.name, e.activity?.name].filter(Boolean).join(' · ') || undefined,
                  is_absence: e.is_absence,
                  cells: {},
                });
              }
              rowMap.get(key)!.cells[e.entry_date] = e;
            }
            const tableRows = Array.from(rowMap.values()).sort((a, b) => {
              if (a.is_absence !== b.is_absence) return a.is_absence ? 1 : -1;
              return a.label.localeCompare(b.label);
            });

            const perDay: Record<string, number> = {};
            let weekTotal = 0;
            for (const e of group.items) {
              perDay[e.entry_date] = (perDay[e.entry_date] ?? 0) + Number(e.hours);
              weekTotal += Number(e.hours);
            }

            const groupKey = `${group.userId}::${group.weekStart}`;
            const isBusy = busy === groupKey;

            return (
              <Card key={groupKey}>
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      {statusFilter === 'submitted' && (
                        <Checkbox
                          checked={selection.has(groupKey)}
                          onCheckedChange={(v) => toggleWeek(groupKey, v === true)}
                          aria-label={`Välj vecka ${isoWeek} för ${profile?.full_name || profile?.email || 'användare'}`}
                        />
                      )}
                      <FileCheck className="h-5 w-5 text-primary" />
                      {profile?.full_name || profile?.email || 'Användare'}
                    </CardTitle>
                    <CardDescription>
                      Vecka {isoWeek}, {isoYear} ({format(ws, 'd MMM', { locale: sv })}–{format(addDays(ws, 6), 'd MMM yyyy', { locale: sv })}) ·{' '}
                      <span className="mono font-semibold">{formatNumber(weekTotal, 2)} h</span> · {group.items.length} poster
                    </CardDescription>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {statusFilter === 'approved' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => recallApproval(group.userId, group.weekStart)}
                        disabled={isBusy}
                        className="gap-1"
                      >
                        <RotateCcw className="h-4 w-4" /> Återkalla godkännande
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => { setReturnDialog({ userId: group.userId, weekStart: group.weekStart }); setReturnComment(''); }}
                      disabled={isBusy}
                      className="gap-1"
                    >
                      <Undo2 className="h-4 w-4" /> Skicka tillbaka
                    </Button>
                    {statusFilter === 'submitted' && (
                      <Button
                        size="sm"
                        onClick={() => approveWeek(group.userId, group.weekStart)}
                        disabled={isBusy}
                        className="gap-1"
                      >
                        {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                        Godkänn vecka
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-xs text-muted-foreground">
                          <th className="text-left p-2 min-w-[200px]">Projekt / Frånvaro</th>
                          {days.map(d => (
                            <th key={fmtDate(d)} className={cn('p-2 text-center min-w-[64px]', isNonWorkingDay(d) && 'bg-muted/60 rounded')}>
                              <div className="font-medium text-foreground">{format(d, 'EEE', { locale: sv })}</div>
                              <div className="mono">{format(d, 'd/M')}</div>
                            </th>
                          ))}
                          <th className="text-right p-2">Summa</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tableRows.map(row => {
                          let rowTotal = 0;
                          for (const c of Object.values(row.cells)) rowTotal += Number(c?.hours ?? 0);
                          return (
                            <tr key={row.key} className="border-t">
                              <td className="p-2 align-middle">
                                <div className="font-medium">{row.label}</div>
                                {row.sublabel && <div className="text-xs text-muted-foreground">{row.sublabel}</div>}
                              </td>
                              {days.map(d => {
                                const date = fmtDate(d);
                                const cell = row.cells[date];
                                const editKey = cell?.id ?? `${row.key}::${date}`;
                                const displayValue = cell ? Number(cell.hours).toString() : '';
                                const localValue = editKey in editing ? editing[editKey] : displayValue;
                                return (
                                  <td key={date} className={cn('p-1 align-middle', isNonWorkingDay(d) && 'bg-muted/40')}>
                                    {cell && !adjustableUserIds.has(cell.user_id) ? (
                                      <div className="h-9 flex items-center justify-center mono">{formatNumber(Number(cell.hours))}</div>
                                    ) : cell ? (
                                      <Input
                                        type="text"
                                        inputMode="decimal"
                                        value={localValue}
                                        onChange={(ev) => setEditing(prev => ({ ...prev, [editKey]: ev.target.value }))}
                                        onBlur={() => {
                                          if (!(editKey in editing)) return;
                                          const next = editing[editKey];
                                          setEditing(prev => { const c = { ...prev }; delete c[editKey]; return c; });
                                          if (next !== displayValue) saveHours(cell, next);
                                        }}
                                        onKeyDown={(ev) => {
                                          if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur();
                                          if (ev.key === 'Escape') {
                                            setEditing(prev => { const c = { ...prev }; delete c[editKey]; return c; });
                                          }
                                        }}
                                        className="h-9 text-center mono px-1"
                                      />
                                    ) : (
                                      <div className="h-9 flex items-center justify-center text-muted-foreground/40">–</div>
                                    )}
                                  </td>
                                );
                              })}
                              <td className="p-2 text-right mono font-semibold">{formatNumber(rowTotal, 2)}</td>
                            </tr>
                          );
                        })}
                        <tr className="border-t bg-muted/40 font-semibold">
                          <td className="p-2 text-right">Totalt</td>
                          {days.map(d => {
                            const date = fmtDate(d);
                            return (
                              <td key={date} className={cn('p-2 text-center mono', isNonWorkingDay(d) && 'bg-muted/60')}>
                                {formatNumber(perDay[date] ?? 0)}
                              </td>
                            );
                          })}
                          <td className="p-2 text-right mono">{formatNumber(weekTotal, 2)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          </>
        )}

        <ConfirmDialog
          show={bulkConfirmOpen}
          title="Godkänn valda veckor"
          message={`Du godkänner ${selection.size} ${selection.size === 1 ? 'vecka' : 'veckor'} på en gång. Kontrollera att du har granskat timmarna i varje vecka.`}
          confirmLabel="Godkänn valda"
          loading={bulkBusy}
          onConfirm={() => { void approveSelected(); }}
          onCancel={() => setBulkConfirmOpen(false)}
        />

        <Dialog open={!!returnDialog} onOpenChange={(o) => !o && setReturnDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Återsänd vecka</DialogTitle>
              <DialogDescription>
                Lämna en kommentar till medarbetaren. Kommentaren sparas på samtliga poster i veckan.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-4">
              <Label htmlFor="ret-comment">Kommentar</Label>
              <Textarea id="ret-comment" rows={4} value={returnComment} onChange={(e) => setReturnComment(e.target.value)}
                placeholder="Förklara varför veckan skickas tillbaka..." />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setReturnDialog(null)}>Avbryt</Button>
              <Button onClick={returnWeek}>Skicka tillbaka</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedPage>
  );
}
