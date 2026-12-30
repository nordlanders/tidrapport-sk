import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useIsMobile } from '@/hooks/use-mobile';
import { formatHoursInput, groupWorkRowsByProject, parseHoursInput, stepHours, weekdayIndex } from '@/lib/day-view';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { formatNumber } from '@/lib/format-number';
import { projectHoverNumberLabel, projectTimeLabel } from '@/lib/project-cost-type';
import { getProjectToday } from '@/lib/project-dates';
import { matchesProjectPickerSearch } from '@/lib/project-picker-search';
import { StatusBadge as CostBadge } from '@/design-system/sundsvall-design-system-e0288b';
import { fetchTimeProjects } from '@/lib/time-projects-service';
import { fetchObjectActivityIds, isActivityAllowedForProject } from '@/lib/object-activities-service';
import { fetchSelectableActivities } from '@/lib/activity-groups-service';
import { shouldSeedDefaultProject, withoutRedundantProjectPlaceholders } from '@/lib/time-default-rows';
import { deleteTimeEntries } from '@/lib/time-entries-service';
import { expectedAfterAbsence, summarizeWeekHours } from '@/lib/week-hours';
import { deleteProjectPlaceholderTemplates, projectsRemovedFromTimesheet } from '@/lib/timesheet-removal-service';
import { allowedTimeTypeId, timeTypesForProject } from '@/lib/project-billing';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import {
  Popover, PopoverContent, PopoverTrigger
} from '@/components/ui/popover';
import {
  HoverCard, HoverCardContent, HoverCardTrigger
} from '@/components/ui/hover-card';
import { Calendar } from '@/components/ui/calendar';
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import {
  Loader2, Plus, Trash2, Clock, ChevronLeft, ChevronRight, ChevronDown, Send, CalendarDays, Save, Undo2, GripVertical, MessageCircle, Minus
} from 'lucide-react';
import { KrBanknote } from '@/components/icons/kr-banknote';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useQuery } from '@tanstack/react-query';
import { fetchUnsubmittedWeeks } from '@/lib/project-followup-service';
import { fetchProjectTimeDetails, type ProjectTimeDetails } from '@/lib/project-time-details-service';
import {
  format, addDays, startOfWeek, endOfWeek, addWeeks, isSameDay
} from 'date-fns';
import { isNonWorkingDay, getSwedishHolidayName, isDayBeforeHoliday, isSwedishHoliday } from '@/lib/swedishHolidays';
import { useBridgeDays } from '@/hooks/useBridgeDays';
import { sv } from 'date-fns/locale';
import { StatusBadge } from '@/components/StatusBadge';
import { cn } from '@/lib/utils';
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChangesWarning';

type TimeType = 'normal' | 'overtime_simple' | 'overtime_qualified';

const TIME_TYPE_LABELS: Record<TimeType, string> = {
  normal: 'Normaltid',
  overtime_simple: 'Enkel övertid',
  overtime_qualified: 'Kvalificerad övertid',
};

interface Project { id: string; name: string; description: string | null; restrict_activities: boolean; require_time_type: boolean; is_default: boolean; is_capex: boolean; economic_project_number: string | null; opex_project_number: string | null; linked_entity_type: string | null; object_number: string | null; is_object_project: boolean; pob_number: string | null; created_at: string; ended_on: string | null; customer: { name: string } | null; }
interface Activity { id: string; name: string; description: string | null; }
interface AbsenceReason { id: string; name: string; is_default: boolean; }
interface TimeTypeOption { id: string; code: TimeType; name: string; billable: boolean; sort_order: number; }
interface Entry {
  id: string; entry_date: string; hours: number;
  status: string; project_id: string | null; activity_id: string | null;
  absence_reason_id: string | null; is_absence: boolean;
  time_type: TimeType;
  time_type_id: string | null;
}

interface Row {
  key: string;                      // unique row key
  local_id?: string;                // present for unsaved/blank rows
  is_absence: boolean;
  project_id: string | null;
  activity_id: string | null;
  absence_reason_id: string | null;
  time_type: TimeType;
  time_type_id: string | null;
  // map of date 'yyyy-MM-dd' -> entry
  cells: Record<string, Entry | undefined>;
}

interface ExtraRow {
  local_id: string;
  is_absence: boolean;
  project_id: string | null;
  activity_id: string | null;
  absence_reason_id: string | null;
  time_type: TimeType;
  time_type_id: string | null;
}

const ABSENCE_PROJECT_VALUE = '__absence__';

const fmt = (d: Date) => format(d, 'yyyy-MM-dd');

// Discriminator: prefer the specific time_types row id when available, otherwise fall back to the code.
// This lets two rows sharing the same code (e.g. "normal" debiterbar vs ej debiterbar) coexist.
function ttDisc(timeType: TimeType | null | undefined, timeTypeId: string | null | undefined) {
  return timeTypeId ?? timeType ?? 'normal';
}

function rowKey(
  isAbsence: boolean,
  projectId: string | null,
  activityId: string | null,
  absenceReasonId: string | null,
  timeTypeDisc: string = 'normal',
) {
  if (isAbsence) return `abs::${absenceReasonId ?? 'none'}`;
  return `${projectId ?? '∅'}::${activityId ?? 'none'}::${timeTypeDisc}`;
}

function newLocalId() {
  return `local-${Math.random().toString(36).slice(2, 10)}`;
}

// Returnerar en innehållsbaserad nyckel om raden är komplett, annars dess local_id.
// Används för att spara sorteringsordning så att nyckeln överlever en omladdning
// (då en extra-rad får en ny rowKey-baserad key när den blir sparad i DB).
function stableKeyForRow(row: { is_absence: boolean; project_id: string | null; activity_id: string | null; absence_reason_id: string | null; time_type: TimeType; time_type_id: string | null; key: string; local_id?: string }) {
  const hasContent = row.is_absence ? !!row.absence_reason_id : !!row.project_id;
  if (hasContent) return rowKey(row.is_absence, row.project_id, row.activity_id, row.absence_reason_id, ttDisc(row.time_type, row.time_type_id));
  return row.local_id ?? row.key;
}

// Legacy row key: prior versions of the app keyed time_row_notes by the time_type
// code (e.g. "normal") rather than by time_type_id. Existing rows in the database
// still use that form, so we also look them up under this legacy key to keep old
// comments visible after the switch to time_type_id-based keys.
function legacyStableKeyForRow(row: { is_absence: boolean; project_id: string | null; activity_id: string | null; absence_reason_id: string | null; time_type: TimeType }) {
  if (row.is_absence) return rowKey(true, null, null, row.absence_reason_id);
  return rowKey(false, row.project_id, row.activity_id, null, row.time_type ?? 'normal');
}

function projectOrderStorageKey(userId: string, weekStart: Date) {
  return `time-project-order::${userId}::${format(weekStart, 'yyyy-MM-dd')}`;
}

// Standardordning per användare som används för veckor utan egen sparad ordning.
function projectOrderDefaultStorageKey(userId: string) {
  return `time-project-order::${userId}::default`;
}

export default function TimePage() {
  const { user, isLineManager } = useAuth();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const [searchParams, setSearchParams] = useSearchParams();
  // On mobile the day view is the default; ?view=week switches back to the week table.
  const dayView = isMobile && searchParams.get('view') !== 'week';
  const [dayIndex, setDayIndex] = useState(() => weekdayIndex(new Date()));
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectSearches, setProjectSearches] = useState<Record<string, string>>({});
  const [projectMetadata, setProjectMetadata] = useState<Project[]>([]);
  const [projectTimeDetails, setProjectTimeDetails] = useState<Record<string, ProjectTimeDetails>>({});
  const [activities, setActivities] = useState<Activity[]>([]);
  const [allowedActivityIds, setAllowedActivityIds] = useState<Set<string>>(new Set());
  // activityId -> set of projectIds it's locked to (empty/missing = all projects)
  const [objectActivityIds, setObjectActivityIds] = useState<Set<string>>(new Set());
  const [activityProjectMap, setActivityProjectMap] = useState<Record<string, Set<string>>>({});
  const [absenceReasons, setAbsenceReasons] = useState<AbsenceReason[]>([]);
  const [timeTypes, setTimeTypes] = useState<TimeTypeOption[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [returnComments, setReturnComments] = useState<Array<{ id: string; comment: string; created_at: string; author_name: string | null }>>([]);
  // Översikt över ALLA återsända veckor för användaren (inte bara aktuell vecka)
  const [returnedWeeks, setReturnedWeeks] = useState<Array<{ weekStart: string; count: number }>>([]);
  const [extraRows, setExtraRows] = useState<ExtraRow[]>([]);
  const [pending, setPending] = useState<Record<string, number>>({});
  // Row keys marked for removal — committed to DB only when user clicks Spara
  const [pendingRemovals, setPendingRemovals] = useState<Set<string>>(new Set());
  // True so snart användaren ändrat något (timmar/rader) — rensas först när Spara körts
  const [dirty, setDirty] = useState(false);
  const [weekStart, setWeekStart] = useState<Date>(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  // User-defined ordering of project blocks (drag and drop). Resets when the week changes.
  const [projectOrder, setProjectOrder] = useState<string[]>([]);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  // Per-row, per-week notes. Keyed by stableKeyForRow (content-based for fully selected rows).
  const [rowNotes, setRowNotes] = useState<Record<string, string>>({});
  const [collapsedProjects, setCollapsedProjects] = useState<Set<string>>(new Set());
  const [collapsedAbsences, setCollapsedAbsences] = useState<Set<string>>(new Set());
  const [totalsExpanded, setTotalsExpanded] = useState<boolean>(false);

  // Ladda/spara komprimerat projekt-tillstånd per användare (localStorage + databas för sessionsöverlevnad)
  useEffect(() => {
    if (!user) return;
    // Snabb lokal hydrering
    try {
      const raw = localStorage.getItem(`collapsed_projects:${user.id}`);
      if (raw) setCollapsedProjects(new Set(JSON.parse(raw) as string[]));
      const rawAbs = localStorage.getItem(`collapsed_absences:${user.id}`);
      if (rawAbs) setCollapsedAbsences(new Set(JSON.parse(rawAbs) as string[]));
      const rawTot = localStorage.getItem(`totals_expanded:${user.id}`);
      if (rawTot) setTotalsExpanded(rawTot === '1');
    } catch { /* ignore */ }
    // Synka från databasen (för nya enheter/sessioner)
    (async () => {
      const { data } = await supabase
        .from('user_ui_preferences')
        .select('collapsed_projects, collapsed_absences, totals_expanded')
        .eq('user_id', user.id)
        .maybeSingle();
      if (!data) return;
      const cp = Array.isArray(data.collapsed_projects) ? (data.collapsed_projects as string[]) : [];
      const ca = Array.isArray(data.collapsed_absences) ? (data.collapsed_absences as string[]) : [];
      setCollapsedProjects(new Set(cp));
      setCollapsedAbsences(new Set(ca));
      setTotalsExpanded(!!data.totals_expanded);
      try {
        localStorage.setItem(`collapsed_projects:${user.id}`, JSON.stringify(cp));
        localStorage.setItem(`collapsed_absences:${user.id}`, JSON.stringify(ca));
        localStorage.setItem(`totals_expanded:${user.id}`, data.totals_expanded ? '1' : '0');
      } catch { /* ignore */ }
    })();
  }, [user]);

  const persistUiPrefs = (patch: { collapsed_projects?: string[]; collapsed_absences?: string[]; totals_expanded?: boolean }) => {
    if (!user) return;
    void supabase.from('user_ui_preferences').upsert({ user_id: user.id, ...patch }, { onConflict: 'user_id' });
  };

  const toggleProjectCollapsed = (projectId: string) => {
    setCollapsedProjects(prev => {
      const next = new Set(prev);
      if (next.has(projectId)) next.delete(projectId); else next.add(projectId);
      if (user) {
        const arr = [...next];
        try { localStorage.setItem(`collapsed_projects:${user.id}`, JSON.stringify(arr)); } catch { /* ignore */ }
        persistUiPrefs({ collapsed_projects: arr });
      }
      return next;
    });
  };
  const toggleAbsenceCollapsed = (absenceReasonId: string) => {
    setCollapsedAbsences(prev => {
      const next = new Set(prev);
      if (next.has(absenceReasonId)) next.delete(absenceReasonId); else next.add(absenceReasonId);
      if (user) {
        const arr = [...next];
        try { localStorage.setItem(`collapsed_absences:${user.id}`, JSON.stringify(arr)); } catch { /* ignore */ }
        persistUiPrefs({ collapsed_absences: arr });
      }
      return next;
    });
  };
  const { isBridgeDay, getBridgeDayName } = useBridgeDays();

  // Varna användaren om de försöker navigera bort med osparade ändringar
  useUnsavedChangesWarning(
    dirty,
    'Du har osparade ändringar (nya projekt eller inrapporterad tid). Vill du lämna sidan ändå?'
  );

  // A day is "off" if it's a weekend, Swedish holiday or an admin-managed bridge day.
  const isOffDay = (d: Date) => isNonWorkingDay(d) || isBridgeDay(d);
  const offDayLabel = (d: Date) => getSwedishHolidayName(d) ?? getBridgeDayName(d);

  useEffect(() => { if (user) load(); }, [user, weekStart, isLineManager]);

  // Earlier weeks with registered hours that were never submitted, so the user is reminded.
  const { data: unsubmittedWeeks = [], refetch: refetchUnsubmittedWeeks } = useQuery({
    queryKey: ['unsubmitted-weeks', user?.id],
    queryFn: fetchUnsubmittedWeeks,
    enabled: !!user?.id,
  });
  useEffect(() => { if (user?.id) void refetchUnsubmittedWeeks(); }, [user?.id, entries, refetchUnsubmittedWeeks]);

  // Hämta alla återsända veckor (oberoende av aktuell vecka) så vi kan notifiera användaren
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('time_entries')
        .select('entry_date')
        .eq('user_id', user.id)
        .eq('status', 'returned');
      if (cancelled) return;
      const counts = new Map<string, number>();
      for (const r of (data ?? []) as Array<{ entry_date: string }>) {
        const ws = fmt(startOfWeek(new Date(r.entry_date + 'T00:00:00'), { weekStartsOn: 1 }));
        counts.set(ws, (counts.get(ws) ?? 0) + 1);
      }
      const list = Array.from(counts.entries())
        .map(([weekStart, count]) => ({ weekStart, count }))
        .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
      setReturnedWeeks(list);
    })();
    return () => { cancelled = true; };
    // Uppdatera även när entries-status ändras i nuvarande vecka (t.ex. efter omsändning)
  }, [user, entries]);

  async function load() {
    setLoading(true);
    setExtraRows([]);
    setPendingRemovals(new Set());
    // Återställ sparad projektordning för aktuell vecka. Om ingen finns används
    // användarens standardordning (senast sparade ordning från någon vecka),
    // så att en ny sortering slår igenom på kommande veckor automatiskt.
    try {
      const raw =
        localStorage.getItem(projectOrderStorageKey(user!.id, weekStart)) ??
        localStorage.getItem(projectOrderDefaultStorageKey(user!.id));
      setProjectOrder(raw ? JSON.parse(raw) : []);
    } catch {
      setProjectOrder([]);
    }
    setDirty(false);
    const ws = fmt(weekStart);
    const we = fmt(endOfWeek(weekStart, { weekStartsOn: 1 }));
    const [
      { data: projData },
      { data: metadata },
      { data: actData },
      allowedActivities,
      objectActivities,
      { data: actProjData },
      { data: absData },
      { data: ttData },
      { data: entryData },
      { data: tplData },
    ] = await Promise.all([
      fetchTimeProjects(user!.id, isLineManager).then(data => ({ data })).catch(() => {
        toast({ title: 'Kunde inte hämta projekt', description: 'Försök igen genom att ladda om sidan.', variant: 'destructive' });
        return { data: [] };
      }),
      supabase.from('projects').select('id, name, description, restrict_activities, require_time_type, is_default, is_capex, economic_project_number, opex_project_number, linked_entity_type, object_number, is_object_project, pob_number, created_at, ended_on, customer:customers(name)').order('name'),
      supabase.from('activities').select('id, name, description').order('name'),
      fetchSelectableActivities(user!.id).catch((error: unknown) => {
        toast({ title: 'Fel', description: error instanceof Error ? error.message : 'Kunde inte hämta tillåtna aktiviteter.', variant: 'destructive' });
        return [];
      }),
      fetchObjectActivityIds().catch((error: unknown) => {
        toast({ title: 'Fel', description: error instanceof Error ? error.message : 'Kunde inte hämta aktiviteterna för objekt och CI.', variant: 'destructive' });
        return new Set<string>();
      }),
      supabase.from('activity_projects').select('activity_id, project_id'),
      supabase.from('absence_reasons').select('id, name, is_default').eq('active', true).order('name'),
      supabase.from('time_types').select('id, code, name, billable, sort_order').eq('active', true).order('sort_order').order('name'),
      supabase.from('time_entries')
        .select('id, entry_date, hours, status, project_id, activity_id, absence_reason_id, is_absence, time_type, time_type_id')
        .eq('user_id', user!.id)
        .gte('entry_date', ws).lte('entry_date', we),
      supabase.from('timesheet_templates')
        .select('project_id, activity_id, absence_reason_id, is_absence, time_type, time_type_id, effective_from')
        .eq('user_id', user!.id)
        .lte('effective_from', we),
    ]);
    const detailProjectIds = [...new Set([...(metadata ?? []), ...(projData ?? [])].map((project) => project.id))];
    const details = await fetchProjectTimeDetails(detailProjectIds).catch(() => {
      toast({ title: 'Kunde inte hämta projektinformation', description: 'Aktivitetstyp, objekt/CI och projektledare visas inte just nu. Försök igen genom att ladda om sidan.', variant: 'destructive' });
      return {};
    });
    setProjectTimeDetails(details);
    setProjects((projData ?? []) as Project[]);
    setProjectMetadata((metadata ?? []) as Project[]);
    setActivities((actData ?? []) as any);
    setAllowedActivityIds(new Set(allowedActivities.map(a => a.id)));
    setObjectActivityIds(objectActivities);
    const apMap: Record<string, Set<string>> = {};
    (actProjData ?? []).forEach((r: any) => {
      if (!apMap[r.activity_id]) apMap[r.activity_id] = new Set();
      apMap[r.activity_id].add(r.project_id);
    });
    setActivityProjectMap(apMap);
    setAbsenceReasons((absData ?? []) as any);
    setTimeTypes((ttData ?? []) as any);
    setEntries((entryData ?? []) as any);

    // Hämta radkommentarer för veckan
    const { data: noteData } = await supabase
      .from('time_row_notes')
      .select('row_key, note')
      .eq('user_id', user!.id)
      .eq('week_start', ws);
    const noteMap: Record<string, string> = {};
    for (const n of (noteData ?? []) as Array<{ row_key: string; note: string }>) {
      noteMap[n.row_key] = n.note;
    }
    setRowNotes(noteMap);

    // Hämta återsändningskommentarer för veckans återsända poster
    const returnedIds = (entryData ?? [])
      .filter((e: any) => e.status === 'returned')
      .map((e: any) => e.id);
    if (returnedIds.length > 0) {
      const { data: cmts } = await supabase
        .from('timesheet_comments')
        .select('id, comment, created_at, author_id')
        .in('time_entry_id', returnedIds)
        .order('created_at', { ascending: false });
      const authorIds = Array.from(new Set((cmts ?? []).map((c: any) => c.author_id)));
      let authorMap: Record<string, string | null> = {};
      if (authorIds.length > 0) {
        const { data: profs } = await supabase.rpc('get_users_display', { _ids: authorIds });
        authorMap = Object.fromEntries(
          (profs ?? []).map((p: any) => [p.id, p.full_name ?? p.email ?? null])
        );
      }
      // Avduplicera identiska kommentarer (samma kommentar sparas på alla poster i veckan)
      const seenC = new Set<string>();
      const unique: Array<{ id: string; comment: string; created_at: string; author_name: string | null }> = [];
      for (const c of (cmts ?? []) as any[]) {
        const k = `${c.author_id}::${c.comment}`;
        if (seenC.has(k)) continue;
        seenC.add(k);
        unique.push({ id: c.id, comment: c.comment, created_at: c.created_at, author_name: authorMap[c.author_id] ?? null });
      }
      setReturnComments(unique);
    } else {
      setReturnComments([]);
    }

    // Helper: pick a stable default time_type id for a given code, preferring billable variant.
    const ttList = (ttData ?? []) as TimeTypeOption[];
    const defaultTtIdForCode = (code: TimeType): string | null => {
      const matches = ttList.filter(t => t.code === code);
      if (matches.length === 0) return null;
      const billable = matches.find(t => t.billable);
      return (billable ?? matches[0]).id;
    };
    // Seed extra rows from saved templates (skip combos already in entries)
    const entryKeys = new Set((entryData ?? []).map((e: any) =>
      rowKey(!!e.is_absence, e.project_id, e.activity_id, e.absence_reason_id, ttDisc(e.time_type ?? 'normal', e.time_type_id))
    ));
    const seeded: ExtraRow[] = [];
    const seen = new Set<string>();
    for (const t of (tplData ?? []) as any[]) {
      const tt = (t.time_type ?? 'normal') as TimeType;
      const isAbs = !!t.is_absence;
      if (!isAbs && !(projData ?? []).some(p => p.id === t.project_id)) continue;
      const tplProject = isAbs ? null : ((projData ?? []) as Project[]).find(p => p.id === t.project_id);
      // Billed (POB) projects only accept billable time types
      const ttId: string | null = allowedTimeTypeId(tplProject, ttList, t.time_type_id ?? defaultTtIdForCode(tt));
      const k = rowKey(isAbs, t.project_id, t.activity_id, t.absence_reason_id, ttDisc(tt, ttId));
      if (entryKeys.has(k) || seen.has(k)) continue;
      seen.add(k);
      seeded.push({
        local_id: newLocalId(),
        is_absence: isAbs,
        project_id: t.project_id,
        activity_id: t.activity_id,
        absence_reason_id: t.absence_reason_id,
        time_type: tt,
        time_type_id: ttId,
      });
    }

    // An old project-only template must not add a blank row beside activity rows.
    const visibleSeeded = withoutRedundantProjectPlaceholders(seeded, entryData ?? []);

    // Default projects are fallbacks only when the project has no rows yet.
    for (const p of projData ?? []) {
      if (!p.is_default || !shouldSeedDefaultProject(p.id, entryData ?? [], visibleSeeded)) continue;
      const ttId = defaultTtIdForCode('normal');
      const k = rowKey(false, p.id, null, null, ttDisc('normal', ttId));
      if (entryKeys.has(k) || seen.has(k)) continue;
      seen.add(k);
      visibleSeeded.push({
        local_id: newLocalId(),
        is_absence: false,
        project_id: p.id,
        activity_id: null,
        absence_reason_id: null,
        time_type: 'normal',
        time_type_id: ttId,
      });
    }
    // Seed default absence reasons – visas automatiskt för alla
    for (const a of (absData ?? []) as any[]) {
      if (!a.is_default) continue;
      const k = rowKey(true, null, null, a.id, 'normal');
      if (entryKeys.has(k) || seen.has(k)) continue;
      seen.add(k);
      visibleSeeded.push({
        local_id: newLocalId(),
        is_absence: true,
        project_id: null,
        activity_id: null,
        absence_reason_id: a.id,
        time_type: 'normal',
        time_type_id: null,
      });
    }
    setExtraRows(visibleSeeded);
    setLoading(false);
  }

  const days = useMemo(
    () => Array.from({ length: 7 }).map((_, i) => addDays(weekStart, i)),
    [weekStart]
  );

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row>();
    // Entries are keyed by their unique combination (saved data)
    for (const e of entries) {
      const tt = (e.time_type ?? 'normal') as TimeType;
      const ttId = e.time_type_id ?? null;
      const isAbs = !!e.is_absence;
      const key = rowKey(isAbs, e.project_id, e.activity_id, e.absence_reason_id, ttDisc(tt, ttId));
      if (!map.has(key)) {
        map.set(key, {
          key,
          is_absence: isAbs,
          project_id: e.project_id,
          activity_id: e.activity_id,
          absence_reason_id: e.absence_reason_id,
          time_type: tt,
          time_type_id: ttId,
          cells: {},
        });
      }
      map.get(key)!.cells[e.entry_date] = e;
    }
    const result = Array.from(map.values());
    // Extra rows (incl. blank drafts) are keyed by their local_id so dropdowns are stable
    for (const r of extraRows) {
      // Skip if this combination is already represented by saved entries
      const fullKey = rowKey(r.is_absence, r.project_id, r.activity_id, r.absence_reason_id, ttDisc(r.time_type, r.time_type_id));
      if ((r.project_id || r.absence_reason_id) && map.has(fullKey)) continue;
      result.push({
        key: r.local_id,
        local_id: r.local_id,
        is_absence: r.is_absence,
        project_id: r.project_id,
        activity_id: r.activity_id,
        absence_reason_id: r.absence_reason_id,
        time_type: r.time_type,
        time_type_id: r.time_type_id,
        cells: {},
      });
    }
    // Preserve insertion order: saved rows first (in entries order), then extra rows in the order they were added.
    // Blank/incomplete rows always go last so the user can fill them in.
    // If the user has manually reordered rows, respect that order first.
    const projectOrderIndex = new Map<string, number>();
    projectOrder.forEach((id, i) => projectOrderIndex.set(id, i));
    const projectNameFor = (r: Row) => projectMetadata.find(x => x.id === r.project_id)?.name ?? '';
    const activityNameFor = (r: Row) => activities.find(x => x.id === r.activity_id)?.name ?? '';
    const timeTypeOrderFor = (r: Row) => timeTypes.find(x => x.code === r.time_type)?.sort_order ?? Number.MAX_SAFE_INTEGER;
    const absenceReasonNameFor = (r: Row) => absenceReasons.find(x => x.id === r.absence_reason_id)?.name ?? '';

    return result.sort((a, b) => {
      const aProject = a.project_id;
      const bProject = b.project_id;
      const aGroupable = a.is_absence ? !!a.absence_reason_id : !!aProject;
      const bGroupable = b.is_absence ? !!b.absence_reason_id : !!bProject;

      // Incomplete rows (no project / no absence reason) always go last
      if (!aGroupable && bGroupable) return 1;
      if (aGroupable && !bGroupable) return -1;

      // Group: project rows first, absence rows after
      if (aGroupable && bGroupable && a.is_absence !== b.is_absence) {
        return a.is_absence ? 1 : -1;
      }

      // Project rows: sort by project order, then project name, then activity name, then time type
      if (!a.is_absence && !b.is_absence) {
        const aOrder = aProject ? (projectOrderIndex.get(aProject) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER;
        const bOrder = bProject ? (projectOrderIndex.get(bProject) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER;
        if (aOrder !== bOrder) return aOrder - bOrder;
        const projectCmp = projectNameFor(a).localeCompare(projectNameFor(b), 'sv');
        if (projectCmp !== 0) return projectCmp;
        // Activities within the same project are always shown in alphabetical order
        const aActivity = activityNameFor(a);
        const bActivity = activityNameFor(b);
        if (aActivity === '' && bActivity !== '') return 1;
        if (aActivity !== '' && bActivity === '') return -1;
        const activityCmp = aActivity.localeCompare(bActivity, 'sv');
        if (activityCmp !== 0) return activityCmp;
        const ttOrder = timeTypeOrderFor(a) - timeTypeOrderFor(b);
        if (ttOrder !== 0) return ttOrder;
        return TIME_TYPE_LABELS[a.time_type].localeCompare(TIME_TYPE_LABELS[b.time_type], 'sv');
      }

      // Absence rows: sort by absence reason name, then time type
      const reasonCmp = absenceReasonNameFor(a).localeCompare(absenceReasonNameFor(b), 'sv');
      if (reasonCmp !== 0) return reasonCmp;
      return TIME_TYPE_LABELS[a.time_type].localeCompare(TIME_TYPE_LABELS[b.time_type], 'sv');
    });
  }, [entries, extraRows, projectMetadata, activities, absenceReasons, timeTypes, projectOrder]);

  const totals = useMemo(() => {
    const perDay: Record<string, number> = {};
    const absencePerDay: Record<string, number> = {};
    let week = 0;
    for (const d of days) { perDay[fmt(d)] = 0; absencePerDay[fmt(d)] = 0; }
    for (const r of rows) {
      if (pendingRemovals.has(r.key)) continue;
      for (const d of days) {
        const date = fmt(d);
        const pendKey = `${r.key}::${date}`;
        const cell = r.cells[date];
        const v = pendKey in pending ? pending[pendKey] : (cell ? Number(cell.hours) : 0);
        perDay[date] += v;
        week += v;
        if (r.is_absence) absencePerDay[date] += v;
      }
    }
    return { perDay, absencePerDay, week };
  }, [rows, days, pending, pendingRemovals]);

  // Förväntade timmar per dag:
  // - 0 h på röda dagar, aftnar och klämdagar
  // - 0 h på vanliga lördagar/söndagar (även om söndagen råkar vara röd dag,
  //   t.ex. pingstdagen – lördagen påverkas inte eftersom den ändå är ledig)
  // - 5 h på vardag (mån–fre) som är dag före en svensk röd dag
  // - 8 h på vanliga arbetsdagar
  const expectedHoursForDay = (d: Date) => {
    if (isOffDay(d)) return 0;
    if (isDayBeforeHoliday(d)) return 5;
    return 8;
  };

  // Förväntade timmar per dag, reducerad med registrerad frånvaro (kappad till 0).
  const expectedHoursForDayWithAbsence = (d: Date) => {
    return expectedAfterAbsence(expectedHoursForDay(d), totals.absencePerDay[fmt(d)] ?? 0);
  };

  // Absence lowers the expected time, so only worked time is compared with it.
  const weekHours = summarizeWeekHours(days.map(d => {
    const absence = totals.absencePerDay[fmt(d)] ?? 0;
    return { expected: expectedHoursForDay(d), worked: (totals.perDay[fmt(d)] ?? 0) - absence, absence };
  }));
  const expectedWeekHours = weekHours.expected;

  function projectLabel(pid: string | null) {
    if (!pid) return '—';
    const p = projectMetadata.find(x => x.id === pid);
    if (!p) return '—';
    return p.customer ? `${p.name} · ${p.customer.name}` : p.name;
  }

  function activityLabel(aid: string | null) {
    if (!aid) return '—';
    return activities.find(x => x.id === aid)?.name ?? '—';
  }

  function absenceReasonLabel(rid: string | null) {
    if (!rid) return '—';
    return absenceReasons.find(x => x.id === rid)?.name ?? '—';
  }

  function ProjectHoverLabel({ projectId }: { projectId: string | null }) {
    const proj = projectId ? projectMetadata.find(p => p.id === projectId) : null;
    if (!proj) return <span>—</span>;
    const label = proj.customer ? `${proj.name} · ${proj.customer.name}` : proj.name;
    const details = projectId ? projectTimeDetails[projectId] : undefined;
    const managerNames = details?.managerNames ?? [];
    // The object section below already shows the object number.
    const projectNumber = proj.is_object_project ? null : projectHoverNumberLabel(proj);
    const hasHoverInformation = Boolean(
      proj.description?.trim() || details || projectNumber || proj.pob_number || proj.created_at || proj.ended_on,
    );
    if (!hasHoverInformation) return <span>{label}</span>;
    return (
      <HoverCard>
        <HoverCardTrigger asChild>
          <span className="cursor-help underline decoration-dotted decoration-muted-foreground/50 underline-offset-2">{label}</span>
        </HoverCardTrigger>
        <HoverCardContent className="w-72">
          <div className="space-y-3">
            <div className="space-y-1">
              <h4 className="text-sm font-semibold">{proj.name}</h4>
              {proj.description?.trim() && (
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{proj.description}</p>
              )}
            </div>
            {(projectNumber || proj.pob_number) && (
              <div className="space-y-1">
                {projectNumber && <p className="text-sm font-semibold">{projectNumber}</p>}
                {proj.pob_number && <p className="text-sm text-muted-foreground">POB-nummer {proj.pob_number}</p>}
              </div>
            )}
            {details?.configurationItem && (
              <div className="space-y-1">
                <p className="text-sm font-semibold">Objekt eller CI</p>
                <p className="text-sm text-muted-foreground">{details.configurationItem}</p>
              </div>
            )}
            {!proj.is_object_project && (
              <div className="space-y-1">
                <p className="text-sm font-semibold">Startdatum</p>
                <p className="text-sm text-muted-foreground">{getProjectToday(new Date(proj.created_at))}</p>
              </div>
            )}
            {proj.ended_on && (
              <div className="space-y-1">
                <p className="text-sm font-semibold">Slutdatum</p>
                <p className="text-sm text-muted-foreground">{proj.ended_on}</p>
              </div>
            )}
            {details && (
              <div className="space-y-1">
                <p className="text-sm font-semibold">Aktivitetstyp</p>
                <p className="text-sm text-muted-foreground">{details.activityType ?? 'Ej angiven'}</p>
              </div>
            )}
            {managerNames.length > 0 && (
              <div className="space-y-1">
                <p className="text-sm font-semibold">Projektledare</p>
                <p className="text-sm text-muted-foreground">{managerNames.join(', ')}</p>
              </div>
            )}
          </div>
        </HoverCardContent>
      </HoverCard>
    );
  }

  function ActivityHoverLabel({ activityId }: { activityId: string | null }) {
    const act = activityId ? activities.find(a => a.id === activityId) : null;
    if (!act) return <span>—</span>;
    if (!act.description?.trim()) return <span>{act.name}</span>;
    return (
      <HoverCard>
        <HoverCardTrigger asChild>
          <span className="cursor-help underline decoration-dotted decoration-muted-foreground/50 underline-offset-2">{act.name}</span>
        </HoverCardTrigger>
        <HoverCardContent className="w-72">
          <div className="space-y-1">
            <h4 className="text-sm font-semibold">{act.name}</h4>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">{act.description}</p>
          </div>
        </HoverCardContent>
      </HoverCard>
    );
  }

  // --- Row controls shared by the week table and the mobile day view ---
  function renderProjectPicker(row: Row, canCollapse: boolean) {
    return (
                                  <div className="flex-1">
                                    <input
                                      className="sk-form-input sk-form-input-sm"
                                      type="search"
                                      aria-label="Sök projekt eller objekt på namn, projektnummer, POB-, objekt- eller CI-nummer"
                                      placeholder="Sök namn eller nummer på projekt, objekt eller CI"
                                      value={projectSearches[row.key] ?? ''}
                                      onChange={(event) => setProjectSearches((previous) => ({ ...previous, [row.key]: event.target.value }))}
                                    />
                                    <Select
                                      value={row.is_absence ? ABSENCE_PROJECT_VALUE : (row.project_id ?? undefined)}
                                      onValueChange={(v) => changeRowProject(row, v)}
                                    >
                                      <SelectTrigger aria-label="Välj projekt">
                                        <SelectValue placeholder={canCollapse ? "Samma projekt" : "Välj projekt"} />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value={ABSENCE_PROJECT_VALUE}>Frånvaro</SelectItem>
                                        {([['Projekt', false], ['Objekt och CI', true]] as const).map(([group, isObject]) => {
                                          const options = projects.filter(p => p.is_object_project === isObject
                                            && (p.id === row.project_id || matchesProjectPickerSearch(p, projectSearches[row.key] ?? '', projectTimeDetails[p.id]?.configurationItem)));
                                          return options.length > 0 && (
                                            <SelectGroup key={group}>
                                              <SelectLabel>{group}</SelectLabel>
                                              {options.map(p => (
                                                <SelectItem key={p.id} value={p.id}>
                                                  {p.name}{projectTimeLabel(p) ? ` — ${projectTimeLabel(p)}` : ''}{p.pob_number ? ` — POB# ${p.pob_number}` : ''}{p.customer ? ` — ${p.customer.name}` : ''}{!p.is_capex && p.economic_project_number ? ` (#${p.economic_project_number})` : ''}
                                                </SelectItem>
                                              ))}
                                            </SelectGroup>
                                          );
                                        })}
                                      </SelectContent>
                                    </Select>
                                    {projectSearches[row.key]?.trim() && !projects.some(p => matchesProjectPickerSearch(p, projectSearches[row.key], projectTimeDetails[p.id]?.configurationItem)) && (
                                      <p role="status">Inga projekt matchar sökningen.</p>
                                    )}
                                  </div>
    );
  }

  function renderActivityPicker(row: Row) {
    return (
                              row.is_absence ? (
                                <Select
                                  value={row.absence_reason_id ?? undefined}
                                  onValueChange={(v) => changeRowAbsenceReason(row, v)}
                                >
                                  <SelectTrigger className="h-9">
                                    <SelectValue placeholder="Välj orsak" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {absenceReasons.length === 0 ? (
                                      <div className="px-2 py-1.5 text-xs text-muted-foreground">
                                        Inga frånvaroorsaker. Be admin lägga till.
                                      </div>
                                    ) : absenceReasons.map(r => (
                                      <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <Select
                                  value={row.activity_id ?? undefined}
                                  onValueChange={(v) => changeRowActivity(row, v)}
                                  disabled={!row.project_id}
                                >
                                  <SelectTrigger
                                    className={cn(
                                      "h-9",
                                      row.project_id && !row.activity_id && "border-destructive ring-1 ring-destructive/40"
                                    )}
                                  >
                                    <SelectValue placeholder="Välj aktivitet *" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {(() => {
                                      const opts = activitiesForProject(row.project_id);
                                      const current = activities.find(a => a.id === row.activity_id);
                                      const displayed = current && !opts.some(a => a.id === current.id) ? [current, ...opts] : opts;
                                      if (displayed.length === 0) {
                                        return (
                                          <div className="sk-form-helper-text">
                                            {activities.length === 0
                                              ? 'Inga aktiviteter. Be admin lägga till.'
                                              : 'Inga aktiviteter är tillgängliga för din användargrupp och detta projekt.'}
                                          </div>
                                        );
                                      }
                                      return displayed.map(a => (
                                        <SelectItem key={a.id} value={a.id} disabled={!opts.some(option => option.id === a.id)}>{a.name}</SelectItem>
                                      ));
                                    })()}
                                  </SelectContent>
                                </Select>
                              )
    );
  }

  function renderTimeTypePicker(row: Row, ttDisabled: boolean) {
                              const proj = row.project_id ? projectMetadata.find(p => p.id === row.project_id) : null;
                              // If project doesn't require a time type, don't show the selector
                              if (proj && !proj.require_time_type) {
                                return <span className="text-xs text-muted-foreground">–</span>;
                              }
                              // Locked when någon cell är godkänd eller när det redan finns sparade poster på raden
                              // (byte av tidstyp skulle annars ge nyckelkonflikt med befintliga poster)
                              // Billed (POB) projects only offer billable time types
                              const allOptions: TimeTypeOption[] = timeTypes.length > 0
                                ? timeTypes
                                : (Object.keys(TIME_TYPE_LABELS) as TimeType[]).map(c => ({
                                    id: c, code: c, name: TIME_TYPE_LABELS[c], billable: c === 'normal', sort_order: 0,
                                  }));
                              const options = timeTypesForProject(proj, allOptions);
                              // Använd id som Select-value så att varianter med samma kod (t.ex. två "normal") går att skilja åt.
                              const selectedId = row.time_type_id
                                ?? options.find(o => o.code === row.time_type && o.billable)?.id
                                ?? options.find(o => o.code === row.time_type)?.id
                                ?? '';
                              // Look up in all types so already saved hours keep showing their type
                              const selectedOpt = allOptions.find(o => o.id === selectedId);
                              const renderLabel = (opt: TimeTypeOption) => (
                                <span className="flex min-w-0 items-center gap-[var(--sk-spacing-6)] whitespace-normal text-left">
                                  {opt.billable
                                    ? <KrBanknote className="h-[18px] w-[18px] text-emerald-600 shrink-0" strokeWidth={2.5} aria-label="Debiterbar" />
                                    : (
                                      <span className="relative inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center" aria-hidden="true">
                                        <KrBanknote className="h-[18px] w-[18px] text-muted-foreground/70" strokeWidth={2.5} />
                                        <span className="absolute inset-0 flex items-center justify-center">
                                          <span className="block h-[2px] w-[130%] rotate-45 bg-muted-foreground rounded" />
                                        </span>
                                      </span>
                                    )}
                                  <span className={cn('min-w-0 break-words', !opt.billable && 'text-muted-foreground')}>
                                    {opt.name}{!opt.billable && <span className="sr-only"> (ej debiterbar)</span>}
                                  </span>
                                </span>
                              );
                              return (
                                <Select
                                  value={selectedId}
                                  onValueChange={(v) => {
                                    const opt = options.find(o => o.id === v);
                                    if (opt) changeRowTimeType(row, opt);
                                  }}
                                  disabled={ttDisabled}
                                >
                                  <SelectTrigger
                                    aria-label="Tidstyp"
                                    className="h-auto min-h-[var(--sk-spacing-36)] gap-[var(--sk-spacing-6)] [&>span]:min-w-0 [&>span]:flex-1 [&>span]:line-clamp-none"
                                  >
                                    <SelectValue>
                                      {selectedOpt ? renderLabel(selectedOpt) : null}
                                    </SelectValue>
                                  </SelectTrigger>
                                  <SelectContent>
                                    {options.map(tt => (
                                      <SelectItem key={tt.id} value={tt.id}>
                                        {renderLabel(tt)}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              );
  }

  function renderNoteButton(row: Row, markedForRemoval: boolean) {
                              const sk = stableKeyForRow(row);
                              const legacySk = legacyStableKeyForRow(row);
                              const fullySelected = row.is_absence ? !!row.absence_reason_id : !!row.project_id;
                              const note = fullySelected ? (rowNotes[sk] ?? rowNotes[legacySk] ?? '') : '';
                              const hasNote = note.trim().length > 0;
                              return (
                                <Popover>
                                  <PopoverTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7"
                                      disabled={!fullySelected || markedForRemoval}
                                      title={hasNote ? note : 'Lägg till kommentar'}
                                      aria-label="Kommentar för raden"
                                    >
                                      <MessageCircle
                                        className={cn(
                                          'h-4 w-4',
                                          hasNote ? 'text-note fill-note' : 'text-muted-foreground',
                                        )}
                                      />
                                    </Button>
                                  </PopoverTrigger>
                                  <PopoverContent className="w-80" align="end">
                                    <RowNoteEditor
                                      initial={note}
                                      onSave={(v) => saveRowNote(row, v)}
                                    />
                                  </PopoverContent>
                                </Popover>
                              );
  }

  // --- Mobile day view: one day at a time, using the same rows and unsaved-changes buffer as the week table ---
  function renderDayView() {
    const day = days[dayIndex] ?? days[0];
    const date = fmt(day);
    const holidayName = offDayLabel(day);
    const dayTotal = totals.perDay[date] ?? 0;
    const dayAbsence = totals.absencePerDay[date] ?? 0;
    const workRows = rows.filter(r => !r.is_absence);
    const absenceRows = rows.filter(r => r.is_absence);
    const { groups: projectGroups, unassigned: unassignedWorkRows } = groupWorkRowsByProject(workRows);
    const openProjectIds = projectGroups
      .map(g => g.projectId)
      .filter(id => !collapsedProjects.has(id));
    const absenceCollapsed = collapsedAbsences.has('__absence_section__');
    const hasUnsavedChanges = Object.keys(pending).length > 0 || pendingRemovals.size > 0 || dirty;
    const hoursFor = (row: Row, dateKey: string) => {
      const pendKey = `${row.key}::${dateKey}`;
      const cell = row.cells[dateKey];
      return pendKey in pending ? pending[pendKey] : (cell ? Number(cell.hours) : 0);
    };

    const handleProjectAccordionChange = (nextOpen: string[]) => {
      const prevSet = new Set(openProjectIds);
      const nextSet = new Set(nextOpen);
      for (const group of projectGroups) {
        if (prevSet.has(group.projectId) !== nextSet.has(group.projectId)) {
          toggleProjectCollapsed(group.projectId);
        }
      }
    };

    const renderCard = (row: Row, inProjectAccordion = false) => {
      const cell = row.cells[date];
      const pendKey = `${row.key}::${date}`;
      const current = hoursFor(row, date);
      const weekTotal = days.reduce((sum, d) => sum + hoursFor(row, fmt(d)), 0);
      const rowLocked = Object.values(row.cells).some(e => e?.status === 'approved');
      const hasAnyEntries = Object.values(row.cells).some(e => !!e);
      const rowReady = row.is_absence ? !!row.absence_reason_id : (!!row.project_id && !!row.activity_id);
      const editableRow = !hasAnyEntries && weekTotal === 0 && !rowReady;
      const markedForRemoval = pendingRemovals.has(row.key);
      const locked = cell?.status === 'approved' || !rowReady || markedForRemoval;
      const proj = row.project_id ? projectMetadata.find(p => p.id === row.project_id) : null;
      const rowName = row.is_absence
        ? absenceReasonLabel(row.absence_reason_id)
        : `${projectLabel(row.project_id)}, ${activityLabel(row.activity_id)}`;
      return (
        <li
          key={row.key}
          className={cn(
            inProjectAccordion ? 'border-t pt-3 space-y-3' : 'rounded-md border p-3 space-y-3',
            row.is_absence
              ? 'bg-absence text-absence-foreground'
              : inProjectAccordion
                ? ''
                : 'bg-card',
            markedForRemoval && 'opacity-50',
          )}
        >
          {editableRow ? (
            <div className="space-y-2">
              {renderProjectPicker(row, false)}
              {renderActivityPicker(row)}
            </div>
          ) : inProjectAccordion ? (
            <div className="font-semibold">
              <ActivityHoverLabel activityId={row.activity_id} />
            </div>
          ) : (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 font-semibold">
                {row.is_absence
                  ? <span>{absenceReasonLabel(row.absence_reason_id)}</span>
                  : <ProjectHoverLabel projectId={row.project_id} />}
                {projectTimeLabel(proj) && (
                  <CostBadge status={proj?.is_capex ? 'warning' : 'info'}>{projectTimeLabel(proj)}</CostBadge>
                )}
              </div>
              {!row.is_absence && (
                <div className="text-sm text-muted-foreground">
                  <ActivityHoverLabel activityId={row.activity_id} />
                </div>
              )}
            </div>
          )}
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              {row.is_absence ? null : renderTimeTypePicker(row, rowLocked || hasAnyEntries)}
            </div>
            {renderNoteButton(row, markedForRemoval)}
            {markedForRemoval ? (
              <Button variant="ghost" size="icon" onClick={() => undoRemoveRow(row.key)} aria-label={`Ångra borttagning av ${rowName}`}>
                <Undo2 className="h-4 w-4" />
              </Button>
            ) : !rowLocked && (
              <Button variant="ghost" size="icon" onClick={() => removeRow(row)} aria-label={`Ta bort raden ${rowName}`}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
          <div className="space-y-2">
            <span className="flex items-center gap-2 text-sm font-medium">
              Timmar
              {cell?.status && cell.status !== 'draft' && <StatusBadge status={cell.status} />}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                aria-label={`Minska timmar för ${rowName}`}
                disabled={locked || current <= 0}
                onClick={() => setCellValue(row, date, String(stepHours(current, -1)))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <div className="min-w-0 flex-1">
                <DayHoursInput
                  value={current}
                  status={cell?.status}
                  disabled={locked}
                  label={`Timmar för ${rowName}`}
                  onLive={(n) => setPending(p => {
                    const saved = cell ? Number(cell.hours) : 0;
                    if (n === saved) {
                      if (!(pendKey in p)) return p;
                      const c = { ...p }; delete c[pendKey]; return c;
                    }
                    if (p[pendKey] === n) return p;
                    return { ...p, [pendKey]: n };
                  })}
                  onCommit={(v) => setCellValue(row, date, v)}
                />
              </div>
              <Button
                variant="outline"
                size="icon"
                aria-label={`Öka timmar för ${rowName}`}
                disabled={locked || current >= 16}
                onClick={() => setCellValue(row, date, String(stepHours(current, 1)))}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </li>
      );
    };

    return (
      <div className="space-y-4">
        <div role="group" aria-label="Välj dag" className="grid grid-cols-7 gap-1">
          {days.map((d, i) => {
            const selected = i === dayIndex;
            const today = isSameDay(d, new Date());
            return (
              <Button
                key={d.toISOString()}
                variant={selected ? 'default' : 'outline'}
                aria-pressed={selected}
                aria-label={`${format(d, 'EEEE', { locale: sv })} ${fmt(d)}${today ? ' (idag)' : ''}`}
                onClick={() => setDayIndex(i)}
                className={cn(
                  'h-auto flex-col gap-0 px-0 py-2',
                  !selected && isOffDay(d) && 'bg-muted',
                  !selected && today && 'border-primary text-primary',
                )}
              >
                <span className="text-xs capitalize">{format(d, 'EEE', { locale: sv })}</span>
                <span className="mono font-semibold">{format(d, 'd')}</span>
                <span className="mono text-xs font-normal">{formatNumber(totals.perDay[fmt(d)] ?? 0, 1)}</span>
              </Button>
            );
          })}
        </div>

        <div className="rounded-md border bg-muted/40 p-3 space-y-1" aria-live="polite">
          <p className="font-semibold">
            <span className="capitalize">{format(day, 'EEEE', { locale: sv })}</span> {date}
            {isSameDay(day, new Date()) ? ' · Idag' : ''}{holidayName ? ` · ${holidayName}` : ''}
          </p>
          <p className="text-sm text-muted-foreground">Normaltid: {formatNumber(expectedHoursForDay(day), 2)} h</p>
          <p className="text-sm">
            Registrerat: <span className="mono font-semibold">{formatNumber(dayTotal, 2)} h</span>
            {dayAbsence > 0 && (
              <span className="text-muted-foreground"> (varav {formatNumber(dayAbsence, 2)} h frånvaro)</span>
            )}
          </p>
        </div>

        <section aria-labelledby="day-view-projects" className="space-y-3">
          <h2 id="day-view-projects" className="text-sm font-semibold text-muted-foreground">Projekt och aktiviteter</h2>
          {workRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Inga rader än. Tryck på Lägg till rad för att börja.</p>
          ) : (
            <div className="space-y-3">
              {projectGroups.length > 0 && (
                <Accordion
                  type="multiple"
                  value={openProjectIds}
                  onValueChange={handleProjectAccordionChange}
                  className="space-y-3"
                >
                  {projectGroups.map(({ projectId, rows: groupRows }) => {
                    const proj = projectMetadata.find(p => p.id === projectId) ?? null;
                    const projectDayTotal = groupRows.reduce((sum, r) => sum + hoursFor(r, date), 0);
                    return (
                      <AccordionItem
                        key={projectId}
                        value={projectId}
                        className="rounded-md border bg-card"
                      >
                        <AccordionTrigger className="gap-3 px-3 py-3 text-left hover:no-underline">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 font-semibold">
                              <span className="break-words"><ProjectHoverLabel projectId={projectId} /></span>
                              {projectTimeLabel(proj) && (
                                <CostBadge status={proj?.is_capex ? 'warning' : 'info'}>
                                  {projectTimeLabel(proj)}
                                </CostBadge>
                              )}
                            </div>
                            <div className="text-xs font-normal text-muted-foreground">
                              {groupRows.length} {groupRows.length === 1 ? 'aktivitet' : 'aktiviteter'}
                            </div>
                          </div>
                          <span className="mono shrink-0 text-sm font-semibold">
                            {formatNumber(projectDayTotal, 2)} h
                          </span>
                        </AccordionTrigger>
                        <AccordionContent className="px-3 pb-3 pt-0">
                          <ul className="space-y-3">
                            {groupRows.map(row => renderCard(row, true))}
                          </ul>
                        </AccordionContent>
                      </AccordionItem>
                    );
                  })}
                </Accordion>
              )}
              {unassignedWorkRows.length > 0 && (
                <ul className="space-y-3">
                  {unassignedWorkRows.map(row => renderCard(row, false))}
                </ul>
              )}
            </div>
          )}
        </section>

        {absenceRows.length > 0 && (
          <section className="space-y-3">
            <Button
              variant="ghost"
              className="w-full justify-between"
              aria-expanded={!absenceCollapsed}
              onClick={() => toggleAbsenceCollapsed('__absence_section__')}
            >
              <span className="flex items-center gap-2">
                {absenceCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                Frånvaro
              </span>
              <span className="mono">{formatNumber(dayAbsence, 2)} h</span>
            </Button>
            {!absenceCollapsed && <ul className="space-y-3">{absenceRows.map(row => renderCard(row, false))}</ul>}
          </section>
        )}

        <Button
          variant={hasUnsavedChanges && !saving ? 'default' : 'outline'}
          onClick={saveAll}
          disabled={saving || !hasUnsavedChanges}
          className="w-full gap-2"
        >
          <Save className="h-4 w-4" /> Spara ändringar
        </Button>
      </div>
    );
  }


  // --- Drag and drop reordering of project blocks ---
  function reorderProjects(fromProjectId: string, toProjectId: string) {
    if (fromProjectId === toProjectId) return;
    const currentProjectIds = rows
      .filter(r => !r.is_absence && r.project_id)
      .map(r => r.project_id!);
    const uniqueProjects = [...new Set(currentProjectIds)];
    const base = projectOrder.length > 0
      ? [...projectOrder.filter(id => uniqueProjects.includes(id)), ...uniqueProjects.filter(id => !projectOrder.includes(id))]
      : uniqueProjects;
    const fromIdx = base.indexOf(fromProjectId);
    const toIdx = base.indexOf(toProjectId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...base];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setProjectOrder(next);
    // Spara per användare och vecka, samt som standardordning så att den
    // slår igenom på kommande veckor som inte har en egen ordning.
    if (user) {
      try {
        const json = JSON.stringify(next);
        localStorage.setItem(projectOrderStorageKey(user.id, weekStart), json);
        localStorage.setItem(projectOrderDefaultStorageKey(user.id), json);
      } catch {
        /* ignore quota errors */
      }
    }
  }

  // Buffrar timändringar i `pending` istället för att skriva direkt till DB.
  // Värdena committas till databasen först när användaren klickar Spara.
  function setCellValue(row: Row, date: string, raw: string) {
    const val = raw.trim().replace(',', '.');
    const num = val === '' ? 0 : Number(val);
    if (Number.isNaN(num) || num < 0) {
      toast({ title: 'Ogiltigt värde', variant: 'destructive' });
      return;
    }
    if (num > 16) {
      toast({ title: 'För många timmar', description: 'Max 16 timmar per post.', variant: 'destructive' });
      return;
    }
    const existing = row.cells[date];
    if (existing?.status === 'approved') {
      toast({ title: 'Godkänd post', description: 'Godkända poster kan inte ändras.', variant: 'destructive' });
      return;
    }
    // Validate daily total <= 16h across all rows
    const currentDayTotal = totals.perDay[date] ?? 0;
    const pendKey = `${row.key}::${date}`;
    const previousVal = pendKey in pending ? pending[pendKey] : (existing ? Number(existing.hours) : 0);
    const newDayTotal = currentDayTotal - previousVal + num;
    if (newDayTotal > 16) {
      toast({
        title: 'Max 16 timmar per dag',
        description: `Dagstotalen skulle bli ${formatNumber(newDayTotal, 2)} h.`,
        variant: 'destructive',
      });
      return;
    }
    const savedHours = existing ? Number(existing.hours) : 0;
    setPending(prev => {
      const next = { ...prev };
      if (num === savedHours) {
        delete next[pendKey];
      } else {
        next[pendKey] = num;
      }
      return next;
    });
    if (num !== savedHours) setDirty(true);
  }

  function removeRow(row: Row) {
    // Blockera borttagning om raden har inrapporterade timmar (sparat eller pending > 0)
    const hasReportedHours = days.some(d => {
      const dayKey = fmt(d);
      const pendKey = `${row.key}::${dayKey}`;
      const cell = row.cells[dayKey];
      const val = pendKey in pending ? pending[pendKey] : (cell ? Number(cell.hours) : 0);
      return val > 0;
    });
    if (hasReportedHours) {
      toast({
        title: 'Kan inte ta bort raden',
        description: 'Ta först bort timmarna (sätt till 0) innan du tar bort raden.',
        variant: 'destructive',
      });
      return;
    }
    const draftIds = Object.values(row.cells).filter(e => e && e.status === 'draft').map(e => e!.id);
    const fullySelected = row.is_absence ? !!row.absence_reason_id : !!row.project_id;
    if (draftIds.length === 0 && !fullySelected) {
      // local-only blank row — remove immediately, nothing to commit
      setExtraRows(prev => prev.filter(r => r.local_id !== row.local_id));
      return;
    }
    // Mark the row as pending removal — actual delete happens on Spara.
    // This also covers saved template rows without hours, so they don't reappear after reload.
    setPendingRemovals(prev => {
      const next = new Set(prev);
      next.add(row.key);
      return next;
    });
    setDirty(true);
    // Drop any pending edits for this row
    setPending(prev => {
      const next: Record<string, number> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith(`${row.key}::`)) next[k] = v;
      }
      return next;
    });
  }

  // Väljer en förvald time_types-rad för en given kod (föredrar debiterbar).
  function defaultTtIdForCode(code: TimeType): string | null {
    const matches = timeTypes.filter(t => t.code === code);
    if (matches.length === 0) return null;
    const billable = matches.find(t => t.billable);
    return (billable ?? matches[0]).id;
  }

  async function deleteTemplateForRow(row: Row) {
    let query = supabase
      .from('timesheet_templates')
      .delete()
      .eq('user_id', user!.id)
      .eq('is_absence', row.is_absence)
      .eq('time_type', row.time_type);

    query = row.time_type_id ? query.eq('time_type_id', row.time_type_id) : query.is('time_type_id', null);
    query = row.project_id ? query.eq('project_id', row.project_id) : query.is('project_id', null);
    query = row.activity_id ? query.eq('activity_id', row.activity_id) : query.is('activity_id', null);
    query = row.absence_reason_id ? query.eq('absence_reason_id', row.absence_reason_id) : query.is('absence_reason_id', null);

    const { error } = await query;
    if (error) throw error;
  }

  function undoRemoveRow(rowKey: string) {
    setPendingRemovals(prev => {
      const next = new Set(prev);
      next.delete(rowKey);
      return next;
    });
  }


  function addBlankRow() {
    setExtraRows(prev => [...prev, {
      local_id: newLocalId(),
      is_absence: false,
      project_id: null,
      activity_id: null,
      absence_reason_id: null,
      time_type: 'normal',
      time_type_id: defaultTtIdForCode('normal'),
    }]);
    setDirty(true);
  }

  function updateRow(row: Row, patch: Partial<ExtraRow>) {
    const next: ExtraRow = {
      local_id: row.local_id ?? newLocalId(),
      is_absence: row.is_absence,
      project_id: row.project_id,
      activity_id: row.activity_id,
      absence_reason_id: row.absence_reason_id,
      time_type: row.time_type,
      time_type_id: row.time_type_id,
      ...patch,
    };
    // Validate dup only when fully selected
    const fullySelected = next.is_absence ? !!next.absence_reason_id : !!next.project_id;
    if (fullySelected) {
      const newKey = rowKey(next.is_absence, next.project_id, next.activity_id, next.absence_reason_id, ttDisc(next.time_type, next.time_type_id));
      const dup = rows.some(r =>
        r.key !== row.key &&
        (r.is_absence ? !!r.absence_reason_id : !!r.project_id) &&
        rowKey(r.is_absence, r.project_id, r.activity_id, r.absence_reason_id, ttDisc(r.time_type, r.time_type_id)) === newKey
      );
      if (dup) {
        toast({ title: 'Raden finns redan', description: 'Den kombinationen är redan tillagd för veckan.', variant: 'destructive' });
        return;
      }
    }
    setExtraRows(prev => {
      const filtered = prev.filter(r => r.local_id !== next.local_id);
      return [...filtered, next];
    });
    setDirty(true);
  }

  function activityAllowedForProject(activityId: string, projectId: string | null): boolean {
    const project = projectId ? projectMetadata.find(p => p.id === projectId) ?? null : null;
    return isActivityAllowedForProject(activityId, project, { allowedIds: allowedActivityIds, objectActivityIds, linkedProjects: activityProjectMap });
  }

  function activitiesForProject(projectId: string | null): Activity[] {
    return activities.filter(a => activityAllowedForProject(a.id, projectId));
  }

  function changeRowProject(row: Row, value: string) {
    if (value === ABSENCE_PROJECT_VALUE) {
      // Switch to absence row
      updateRow(row, {
        is_absence: true,
        project_id: null,
        activity_id: null,
        absence_reason_id: null,
        time_type: 'normal',
        time_type_id: null,
      });
      return;
    }
    // Keep current activity only if still allowed for the new project
    const keepActivity = !row.is_absence
      && row.activity_id
      && activityAllowedForProject(row.activity_id, value);
    const newProj = projectMetadata.find(p => p.id === value);
    const forceNormal = !!(newProj && !newProj.require_time_type);
    const nextTimeType: TimeType = forceNormal ? 'normal' : row.time_type;
    const nextTimeTypeId: string | null = forceNormal
      ? defaultTtIdForCode('normal')
      : allowedTimeTypeId(newProj, timeTypes, row.time_type_id ?? defaultTtIdForCode(row.time_type));
    updateRow(row, {
      is_absence: false,
      project_id: value,
      activity_id: keepActivity ? row.activity_id : null,
      absence_reason_id: null,
      time_type: timeTypes.find(t => t.id === nextTimeTypeId)?.code ?? nextTimeType,
      time_type_id: nextTimeTypeId,
    });
  }


  function changeRowActivity(row: Row, activityId: string | null) {
    updateRow(row, { activity_id: activityId });
  }

  function changeRowAbsenceReason(row: Row, reasonId: string) {
    updateRow(row, { absence_reason_id: reasonId });
  }

  function changeRowTimeType(row: Row, option: TimeTypeOption) {
    updateRow(row, { time_type: option.code, time_type_id: option.id });
  }

  // Sparar en kommentar för en rad i den aktuella veckan.
  // Tom kommentar = ta bort. Kräver att raden är fullt vald (projekt/aktivitet eller frånvaroorsak).
  async function saveRowNote(row: Row, note: string) {
    const fullySelected = row.is_absence ? !!row.absence_reason_id : !!row.project_id;
    if (!fullySelected) {
      toast({
        title: 'Välj projekt/orsak först',
        description: 'Slutför raden innan du sparar en kommentar.',
        variant: 'destructive',
      });
      return;
    }
    const sk = stableKeyForRow(row);
    const legacySk = legacyStableKeyForRow(row);
    const prev = rowNotes[sk] ?? rowNotes[legacySk] ?? '';
    const next = note;
    if (prev === next) return;
    const ws = fmt(weekStart);
    // Always clean up any legacy-keyed note for this row so it doesn't shadow the
    // new key after reload. Ignore errors — the row may simply not exist.
    if (legacySk !== sk) {
      await supabase
        .from('time_row_notes')
        .delete()
        .eq('user_id', user!.id)
        .eq('week_start', ws)
        .eq('row_key', legacySk);
    }
    if (next.trim() === '') {
      const { error } = await supabase
        .from('time_row_notes')
        .delete()
        .eq('user_id', user!.id)
        .eq('week_start', ws)
        .eq('row_key', sk);
      if (error) {
        toast({ title: 'Fel', description: error.message, variant: 'destructive' });
        return;
      }
      setRowNotes(p => {
        const c = { ...p };
        delete c[sk];
        delete c[legacySk];
        return c;
      });
    } else {
      const { error } = await supabase
        .from('time_row_notes')
        .upsert(
          { user_id: user!.id, week_start: ws, row_key: sk, note: next },
          { onConflict: 'user_id,week_start,row_key' },
        );
      if (error) {
        toast({ title: 'Fel', description: error.message, variant: 'destructive' });
        return;
      }
      setRowNotes(p => {
        const c = { ...p, [sk]: next };
        delete c[legacySk];
        return c;
      });
    }
  }


  async function submitWeek() {
    // Flush any pending edit in the currently focused input (saves on blur)
    const active = document.activeElement as HTMLElement | null;
    if (active && 'blur' in active) active.blur();
    // Wait for any in-flight saves to finish (max ~5s)
    for (let i = 0; i < 50; i++) {
      if (!saving && Object.keys(pending).length === 0) break;
      await new Promise(r => setTimeout(r, 100));
    }
    if (saving || Object.keys(pending).length > 0) {
      toast({
        title: 'Osparade ändringar',
        description: 'Vänta tills alla ändringar är sparade innan du skickar in veckan.',
        variant: 'destructive',
      });
      return;
    }
    // Hämta alla utkast/återsända poster för veckan direkt från databasen
    // för att inte missa poster som kan ha hamnat utanför lokalt state.
    const ws = fmt(weekStart);
    const we = fmt(endOfWeek(weekStart, { weekStartsOn: 1 }));
    const { data: weekRows, error: fetchErr } = await supabase
      .from('time_entries')
      .select('id, status, is_absence, activity_id')
      .eq('user_id', user!.id)
      .gte('entry_date', ws)
      .lte('entry_date', we)
      .in('status', ['draft', 'returned']);
    if (fetchErr) {
      toast({ title: 'Fel', description: fetchErr.message, variant: 'destructive' });
      return;
    }
    const draftEntries = (weekRows ?? []) as Array<{ id: string; status: string; is_absence: boolean; activity_id: string | null }>;
    const missingActivity = draftEntries.some(e => !e.is_absence && !e.activity_id);
    if (missingActivity) {
      toast({
        title: 'Aktivitet saknas',
        description: 'Alla projekttimmar måste ha en vald aktivitet innan inskick.',
        variant: 'destructive',
      });
      return;
    }
    const draftIds = draftEntries.map(e => e.id);
    if (draftIds.length === 0) {
      toast({ title: 'Inget att skicka', description: 'Inga utkast eller återsända poster denna vecka.' });
      return;
    }
    const absenceNote = weekHours.absence > 0 ? ` Frånvaron (${formatNumber(weekHours.absence, 2)} h) är redan avdragen från den förväntade tiden.` : '';
    if (!weekHours.meetsMinimum) {
      toast({
        title: 'För få timmar',
        description: `Veckan har ${formatNumber(weekHours.worked, 2)} arbetade timmar. Minst 75 % av den förväntade arbetstiden (${formatNumber(weekHours.minimum, 2)} h av ${formatNumber(expectedWeekHours, 2)} h) krävs för att skicka in.${absenceNote}`,
        variant: 'destructive',
      });
      return;
    }
    if (!weekHours.isComplete) {
      const ok = window.confirm(
        `Veckan har ${formatNumber(weekHours.worked, 2)} arbetade timmar av förväntade ${formatNumber(expectedWeekHours, 2)} h.${absenceNote} Vill du ändå skicka in den?`
      );
      if (!ok) return;
    }
    const { error } = await supabase.from('time_entries').update({ status: 'submitted' }).in('id', draftIds);
    if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    else {
      toast({ title: 'Vecka inskickad', description: `${draftIds.length} poster skickade för godkännande.` });
      load();
    }
  }

  async function saveTemplatesFromRows(): Promise<number> {
    // Save all rows that are fully selected as user templates
    const seen = new Set<string>();
    const payload: {
      user_id: string;
      project_id: string | null;
      activity_id: string | null;
      absence_reason_id: string | null;
      is_absence: boolean;
      time_type: TimeType;
      time_type_id: string | null;
      effective_from: string;
    }[] = [];
    const ws = fmt(weekStart);
    for (const r of rows) {
      if (pendingRemovals.has(r.key)) continue;
      if (!r.is_absence && r.activity_id && !allowedActivityIds.has(r.activity_id)) continue;
      // The database refuses templates with an activity that is no longer standard on objects.
      if (!r.is_absence && r.activity_id && !objectActivityIds.has(r.activity_id) && projectMetadata.find(p => p.id === r.project_id)?.is_object_project) continue;
      const fullySelected = r.is_absence ? !!r.absence_reason_id : !!r.project_id;
      if (!fullySelected) continue;
      const k = rowKey(r.is_absence, r.project_id, r.activity_id, r.absence_reason_id, ttDisc(r.time_type, r.time_type_id));
      if (seen.has(k)) continue;
      seen.add(k);
      payload.push({
        user_id: user!.id,
        project_id: r.project_id,
        activity_id: r.activity_id,
        absence_reason_id: r.absence_reason_id,
        is_absence: r.is_absence,
        time_type: r.time_type,
        time_type_id: r.time_type_id,
        effective_from: ws,
      });
    }
    if (payload.length === 0) return 0;
    // Fetch existing templates for this user and skip duplicates (no unique constraint to upsert against)
    const { data: existing, error: fetchErr } = await supabase
      .from('timesheet_templates')
      .select('project_id,activity_id,absence_reason_id,is_absence,time_type,time_type_id')
      .eq('user_id', user!.id);
    if (fetchErr) throw fetchErr;
    const existingKeys = new Set(
      (existing ?? []).map((t: any) => rowKey(t.is_absence, t.project_id, t.activity_id, t.absence_reason_id, ttDisc(t.time_type as TimeType, t.time_type_id)))
    );
    const toInsert = payload.filter(p =>
      !existingKeys.has(rowKey(p.is_absence, p.project_id, p.activity_id, p.absence_reason_id, ttDisc(p.time_type, p.time_type_id)))
    );
    if (toInsert.length === 0) return 0;
    const { error } = await supabase.from('timesheet_templates').insert(toInsert);
    if (error) throw error;
    return toInsert.length;
  }

  // Entries the database kept (already submitted or approved) are counted so the user is told.
  async function commitPendingRemovals(): Promise<{ removed: number; kept: number }> {
    if (pendingRemovals.size === 0) return { removed: 0, kept: 0 };
    const idsByRow = new Map<string, string[]>();
    const localIdsToDrop: string[] = [];
    const removedKeys: string[] = [];
    for (const r of rows) {
      if (!pendingRemovals.has(r.key)) continue;
      removedKeys.push(r.key);
      idsByRow.set(r.key, Object.values(r.cells).filter(cell => !!cell).map(cell => cell.id));
      if (r.local_id) localIdsToDrop.push(r.local_id);
    }
    const ids = [...idsByRow.values()].flat();
    const deleted = await deleteTimeEntries(ids);
    // A row with remaining entries stays, together with its template.
    const removedRows = new Set([...idsByRow].filter(([, rowIds]) => rowIds.every(id => deleted.has(id))).map(([key]) => key));
    await Promise.all(rows.filter(r => removedRows.has(r.key)).map(deleteTemplateForRow));
    await deleteProjectPlaceholderTemplates(user!.id, projectsRemovedFromTimesheet(rows, removedRows));
    if (localIdsToDrop.length > 0) {
      setExtraRows(prev => prev.filter(r => !localIdsToDrop.includes(r.local_id)));
    }
    // Clear the pending removals so the markers go away
    setPendingRemovals(prev => {
      const next = new Set(prev);
      for (const k of removedKeys) next.delete(k);
      return next;
    });
    return { removed: removedRows.size, kept: ids.length - deleted.size };
  }

  // Skriver alla buffrade timändringar (`pending`) till databasen.
  async function commitPendingHours(): Promise<{ saved: number; kept: number }> {
    const keys = Object.keys(pending);
    if (keys.length === 0) return { saved: 0, kept: 0 };
    let kept = 0;
    const inserts: any[] = [];
    const updates: { id: string; hours: number }[] = [];
    const deletes: string[] = [];
    let changeCount = 0;
    for (const pendKey of keys) {
      const sep = pendKey.lastIndexOf('::');
      const rowK = pendKey.slice(0, sep);
      const date = pendKey.slice(sep + 2);
      const row = rows.find(r => r.key === rowK);
      if (!row) continue;
      // Skip rows that are about to be removed — handled separately
      if (pendingRemovals.has(row.key)) continue;
      const num = pending[pendKey];
      const existing = row.cells[date];
      if (existing) {
        if (existing.status === 'approved') continue;
        if (num === 0) {
          deletes.push(existing.id);
        } else if (Number(existing.hours) !== num) {
          updates.push({ id: existing.id, hours: num });
        }
      } else if (num > 0) {
        if (row.is_absence) {
          if (!row.absence_reason_id) continue;
          inserts.push({
            user_id: user!.id,
            project_id: null,
            activity_id: null,
            absence_reason_id: row.absence_reason_id,
            is_absence: true,
            entry_date: date,
            hours: num,
            time_type: 'normal',
            time_type_id: row.time_type_id ?? null,
          });
        } else {
          if (!row.project_id || !row.activity_id) continue;
          inserts.push({
            user_id: user!.id,
            project_id: row.project_id,
            activity_id: row.activity_id,
            absence_reason_id: null,
            is_absence: false,
            entry_date: date,
            hours: num,
            time_type: row.time_type,
            time_type_id: row.time_type_id ?? null,
          });
        }
      }
    }
    const cols = 'id, entry_date, hours, status, project_id, activity_id, absence_reason_id, is_absence, time_type, time_type_id';
    if (deletes.length > 0) {
      const deleted = await deleteTimeEntries(deletes);
      setEntries(prev => prev.filter(e => !deleted.has(e.id)));
      changeCount += deleted.size;
      kept = deletes.length - deleted.size;
    }
    for (const u of updates) {
      const { error } = await supabase.from('time_entries').update({ hours: u.hours }).eq('id', u.id);
      if (error) throw error;
      setEntries(prev => prev.map(e => e.id === u.id ? { ...e, hours: u.hours } : e));
      changeCount += 1;
    }
    if (inserts.length > 0) {
      const { data, error } = await supabase.from('time_entries').insert(inserts).select(cols);
      if (error) throw error;
      if (data) setEntries(prev => [...prev, ...(data as any[])]);
      changeCount += inserts.length;
    }
    setPending({});
    return { saved: changeCount, kept };
  }

  async function saveAll() {
    // Trigger blur on the active input to flush any in-progress text into pending.
    const active = document.activeElement as HTMLElement | null;
    if (active && 'blur' in active) active.blur();
    await new Promise(r => setTimeout(r, 50));
    setSaving(true);
    try {
      const { saved: hourCount, kept: keptHours } = await commitPendingHours();
      const { removed: removedCount, kept: keptRows } = await commitPendingRemovals();
      const keptCount = keptHours + keptRows;
      const tplCount = await saveTemplatesFromRows();
      const parts: string[] = [];
      if (hourCount > 0) parts.push(`${hourCount} timändring(ar) sparade`);
      if (removedCount > 0) parts.push(`${removedCount} rad(er) borttagna`);
      if (tplCount > 0) parts.push(`${tplCount} rad(er) sparade som mall`);
      if (keptCount > 0) {
        const saved = parts.length > 0 ? ` I övrigt: ${parts.join('. ')}.` : '';
        toast({
          title: 'Timmarna kunde inte tas bort',
          description: `${keptCount} ${keptCount === 1 ? 'tidpost finns' : 'tidposter finns'} kvar, eftersom inskickade och godkända timmar inte går att ta bort. Be din chef skicka tillbaka veckan.${saved}`,
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Sparat',
          description: parts.length > 0 ? parts.join('. ') + '.' : 'Inga ändringar att spara.',
        });
      }
      // Reload also puts the stored hours back in cells whose entries were kept.
      if (removedCount > 0 || keptCount > 0) await load();
      setDirty(false);
    } catch (e: any) {
      toast({ title: 'Fel', description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  }

  // On entering an empty week: show one blank row (without marking dirty).
  useEffect(() => {
    if (loading) return;
    if (entries.length === 0 && extraRows.length === 0 && projects.length > 0) {
      setExtraRows([{
        local_id: newLocalId(),
        is_absence: false,
        project_id: null,
        activity_id: null,
        absence_reason_id: null,
        time_type: 'normal',
        time_type_id: defaultTtIdForCode('normal'),
      }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // Derive overall week status (worst-case display)
  const weekStatuses = new Set(entries.map(e => e.status));

  return (
    <ProtectedPage>
      <div className="space-y-6 fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Tidregistrering</h1>
            <p className="text-muted-foreground mt-1">{dayView ? 'Fyll i timmar per projekt och aktivitet för vald dag' : 'Fyll i timmar per projekt och aktivitet i veckotabellen'}</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="outline" size="icon" onClick={() => setWeekStart(addWeeks(weekStart, -1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="px-4 py-2 text-sm font-medium min-w-[220px] justify-center gap-2"
                >
                  <CalendarDays className="h-4 w-4 opacity-70" />
                  v.{format(weekStart, 'w', { locale: sv })} • {format(weekStart, 'd MMM', { locale: sv })} – {format(endOfWeek(weekStart, { weekStartsOn: 1 }), 'd MMM yyyy', { locale: sv })}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="center">
                <Calendar
                  mode="single"
                  selected={weekStart}
                  onSelect={(d) => d && setWeekStart(startOfWeek(d, { weekStartsOn: 1 }))}
                  weekStartsOn={1}
                  showWeekNumber
                  locale={sv}
                  initialFocus
                  className={cn('p-3 pointer-events-auto')}
                />
              </PopoverContent>
            </Popover>
            <Button variant="outline" size="icon" onClick={() => setWeekStart(addWeeks(weekStart, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="outline" onClick={() => { setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 })); setDayIndex(weekdayIndex(new Date())); }}>
              Idag
            </Button>
            {isMobile && (
              <ToggleGroup
                type="single"
                variant="outline"
                aria-label="Välj vy"
                value={dayView ? 'day' : 'week'}
                onValueChange={(value) => {
                  if (!value) return;
                  setSearchParams((previous) => {
                    const next = new URLSearchParams(previous);
                    if (value === 'week') next.set('view', 'week');
                    else next.delete('view');
                    return next;
                  }, { replace: true });
                }}
              >
                <ToggleGroupItem value="day">Dag</ToggleGroupItem>
                <ToggleGroupItem value="week">Vecka</ToggleGroupItem>
              </ToggleGroup>
            )}
          </div>
        </div>

        {(() => {
          const currentWs = fmt(weekStart);
          const others = returnedWeeks.filter(w => w.weekStart !== currentWs);
          if (others.length === 0) return null;
          return (
            <Alert className="border-warning/40 bg-warning/10">
              <Undo2 className="h-4 w-4" />
              <AlertTitle>
                {others.length === 1
                  ? 'Du har en återsänd vecka som behöver åtgärdas'
                  : `Du har ${others.length} återsända veckor som behöver åtgärdas`}
              </AlertTitle>
              <AlertDescription>
                <div className="mt-2 flex flex-wrap gap-2">
                  {others.map(w => {
                    const d = new Date(w.weekStart + 'T00:00:00');
                    return (
                      <Button
                        key={w.weekStart}
                        size="sm"
                        variant="outline"
                        onClick={() => setWeekStart(d)}
                        className="gap-2"
                      >
                        <CalendarDays className="h-4 w-4" />
                        Vecka {format(d, 'w', { locale: sv })}, {format(d, 'yyyy', { locale: sv })}
                        <span className="text-xs text-muted-foreground">
                          ({format(d, 'd MMM', { locale: sv })}–{format(endOfWeek(d, { weekStartsOn: 1 }), 'd MMM', { locale: sv })})
                        </span>
                      </Button>
                    );
                  })}
                </div>
              </AlertDescription>
            </Alert>
          );
        })()}

        {(() => {
          const currentWs = fmt(weekStart);
          const others = unsubmittedWeeks.filter(w => w.weekStart !== currentWs);
          if (others.length === 0) return null;
          return (
            <Alert className="border-warning/40 bg-warning/10">
              <CalendarDays className="h-4 w-4" />
              <AlertTitle>
                {others.length === 1
                  ? 'Du har en tidigare vecka som inte är inskickad'
                  : `Du har ${others.length} tidigare veckor som inte är inskickade`}
              </AlertTitle>
              <AlertDescription>
                <p>Öppna veckan, kontrollera timmarna och skicka in den för godkännande.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {others.map(w => {
                    const d = new Date(w.weekStart + 'T00:00:00');
                    return (
                      <Button
                        key={w.weekStart}
                        size="sm"
                        variant="outline"
                        onClick={() => setWeekStart(d)}
                        className="gap-2"
                      >
                        <CalendarDays className="h-4 w-4" />
                        Vecka {format(d, 'I', { locale: sv })}, {format(d, 'RRRR', { locale: sv })}
                        <span className="text-xs text-muted-foreground">
                          ({formatNumber(w.hours, 2)} h ej inskickade)
                        </span>
                      </Button>
                    );
                  })}
                </div>
              </AlertDescription>
            </Alert>
          );
        })()}

        <Card>
          <CardHeader className={cn('flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 space-y-0', dayView && 'px-3')}>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary" />
                {dayView ? 'Dagsvy' : 'Veckotabell'}
              </CardTitle>
              <CardDescription className="flex flex-wrap items-center gap-2 mt-1">
                Arbetad tid: <span className={cn('mono font-semibold', weekHours.isComplete ? 'text-foreground' : 'text-warning')}>{formatNumber(weekHours.worked, 2)} h</span>
                <span className="text-xs text-muted-foreground">av {formatNumber(expectedWeekHours, 2)} h</span>
                {weekHours.absence > 0 && (
                  <span className="text-xs text-muted-foreground">(+ {formatNumber(weekHours.absence, 2)} h frånvaro)</span>
                )}
                {weekStatuses.size > 0 && (
                  <span className="flex gap-1 ml-2">
                    {[...weekStatuses].map(s => <StatusBadge key={s} status={s} />)}
                  </span>
                )}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              {(() => {
                const hasUnsavedChanges = Object.keys(pending).length > 0 || pendingRemovals.size > 0 || dirty;
                return (
                  <Button
                    variant={hasUnsavedChanges && !saving ? 'default' : 'outline'}
                    onClick={saveAll}
                    disabled={saving || !hasUnsavedChanges}
                    className="gap-2"
                  >
                    <Save className="h-4 w-4" /> Spara
                  </Button>
                );
              })()}
            </div>
          </CardHeader>
          <CardContent className={cn(dayView && 'px-3')}>
            {!loading && returnComments.length > 0 && entries.some(e => e.status === 'returned') && (
              <Alert className="mb-4 border-warning/40 bg-warning/10">
                <MessageCircle className="h-4 w-4" />
                <AlertTitle>Veckan har skickats tillbaka</AlertTitle>
                <AlertDescription>
                  <ul className="mt-2 space-y-2">
                    {returnComments.map(c => (
                      <li key={c.id} className="text-sm">
                        <div className="whitespace-pre-wrap">{c.comment}</div>
                        <div className="text-xs text-muted-foreground mt-1">
                          – {c.author_name ?? 'Granskare'} · {format(new Date(c.created_at), 'yyyy-MM-dd HH:mm')}
                        </div>
                      </li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : projects.length === 0 && entries.length === 0 && extraRows.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                Inga aktiva projekt finns. Be admin lägga till projekt.
              </p>
            ) : (
              <div className="overflow-x-auto">
                {dayView ? renderDayView() : (
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="w-6"></th>
                      <th className="text-left font-medium text-muted-foreground p-2 min-w-[180px]">Projekt</th>
                      <th className="text-left font-medium text-muted-foreground p-2 min-w-[140px]">Aktivitet</th>
                      <th className="text-left font-medium text-muted-foreground p-2 min-w-[160px]">Tidstyp</th>
                      {days.map(d => {
                        const wknd = isOffDay(d);
                        const holidayName = offDayLabel(d);
                        const today = isSameDay(d, new Date());
                        return (
                          <th
                            key={d.toISOString()}
                            title={holidayName ?? undefined}
                            className={cn(
                              'text-center font-medium p-2 min-w-[72px] text-muted-foreground',
                              wknd && 'bg-muted',
                              today && 'bg-primary/10 text-primary border-x-2 border-t-2 border-primary',
                            )}
                          >
                            <div className="capitalize">{format(d, 'EEE', { locale: sv })}</div>
                            <div className="text-xs font-normal">{format(d, 'd/M', { locale: sv })}</div>
                            {today && (
                              <div className="text-[10px] font-semibold uppercase tracking-wide">Idag</div>
                            )}
                            {holidayName && (
                              <div className="text-[10px] font-normal text-muted-foreground truncate max-w-[80px]" title={holidayName}>
                                {holidayName}
                              </div>
                            )}
                          </th>
                        );
                      })}
                      <th className="text-right font-medium text-muted-foreground p-2 min-w-[72px]">Summa</th>
                      <th className="text-center font-medium text-muted-foreground p-2 min-w-[80px]">Kommentar</th>
                      <th className="w-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={14} className="text-center text-muted-foreground py-10">
                          Inga rader än. Klicka <strong>Lägg till rad</strong> för att börja.
                        </td>
                      </tr>
                    ) : rows.flatMap((row, idx) => {
                      const rowTotal = days.reduce((s, d) => {
                        const date = fmt(d);
                        const pendKey = `${row.key}::${date}`;
                        const v = pendKey in pending ? pending[pendKey] : Number(row.cells[date]?.hours ?? 0);
                        return s + v;
                      }, 0);
                      const rowLocked = Object.values(row.cells).some(e => e?.status === 'approved');
                      const hasAnyEntries = Object.values(row.cells).some(e => !!e);
                      const fullySelected = row.is_absence ? !!row.absence_reason_id : (!!row.project_id && !!row.activity_id);
                      // Lås projekt/aktivitet/orsak så snart raden är fullt vald — visas då som vanlig text
                      const editableRow = !hasAnyEntries && rowTotal === 0 && !fullySelected;
                      const markedForRemoval = pendingRemovals.has(row.key);
                      // Tydlig avskiljande linje när vi byter mellan projekt- och frånvarorader
                      const prev = idx > 0 ? rows[idx - 1] : null;
                      const sectionBoundary = prev !== null && prev.is_absence !== row.is_absence;

                      // Grupphuvud per projekt (kan komprimeras/expanderas)
                      const projectId = !row.is_absence ? row.project_id : null;
                      const prevProjectId = prev && !prev.is_absence ? prev.project_id : null;
                      const newProjectGroup = !!projectId && projectId !== prevProjectId;
                      const nodes: React.ReactNode[] = [];
                      const projectRows = projectId ? rows.filter(r => !r.is_absence && r.project_id === projectId) : [];
                      // Alla projekt visas med egen grupprad, även de med endast en aktivitet
                      const canCollapse = projectRows.length > 0;
                      const isCollapsed = canCollapse && !!projectId && collapsedProjects.has(projectId);
                      const isSingleActivityProject = false;

                      if (newProjectGroup && projectId) {
                        const proj = projectMetadata.find(p => p.id === projectId);
                        const projectWeekTotal = projectRows.reduce((s, r) => s + days.reduce((s2, d) => {
                          const date = fmt(d);
                          const pendKey = `${r.key}::${date}`;
                          return s2 + (pendKey in pending ? pending[pendKey] : Number(r.cells[date]?.hours ?? 0));
                        }, 0), 0);
                        const activityCount = projectRows.length;

                        if (canCollapse) {
                          nodes.push(
                            <tr
                              key={`group:${projectId}`}
                              draggable={false}
                              onDragOver={(e) => {
                                if (!draggingKey || draggingKey === projectId) return;
                                e.preventDefault();
                                if (dragOverKey !== projectId) setDragOverKey(projectId);
                              }}
                              onDragLeave={() => {
                                if (dragOverKey === projectId) setDragOverKey(null);
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                if (draggingKey && draggingKey !== projectId) {
                                  reorderProjects(draggingKey, projectId);
                                }
                                setDraggingKey(null);
                                setDragOverKey(null);
                              }}
                              onClick={() => toggleProjectCollapsed(projectId)}
                              className={cn(
                                'border-b bg-muted hover:bg-muted/80 italic cursor-pointer',
                                sectionBoundary && 'border-t-2 border-t-foreground/40',
                                draggingKey === projectId && 'opacity-40',
                                dragOverKey === projectId && draggingKey !== projectId && 'bg-primary/10',
                              )}
                            >
                              <td className="p-1 align-middle text-center">
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); toggleProjectCollapsed(projectId); }}
                                  className="p-1 inline-flex items-center justify-center rounded hover:bg-muted/80"
                                  aria-label={isCollapsed ? 'Expandera projekt' : 'Komprimera projekt'}
                                >
                                  {isCollapsed
                                    ? <ChevronRight className="h-4 w-4 inline" />
                                    : <ChevronDown className="h-4 w-4 inline" />}
                                </button>
                              </td>
                              <td className="p-2 align-middle font-bold italic" colSpan={3}>
                                <span className="inline-flex items-center gap-2 flex-wrap">
                                  <span className="inline-flex items-center gap-2 whitespace-normal">
                                    <button
                                      type="button"
                                      draggable
                                      onClick={(e) => e.stopPropagation()}
                                      onDragStart={(e) => {
                                        setDraggingKey(projectId);
                                        e.dataTransfer.effectAllowed = 'move';
                                        try { e.dataTransfer.setData('text/plain', projectId); } catch {}
                                      }}
                                      onDragEnd={() => { setDraggingKey(null); setDragOverKey(null); }}
                                      className="shrink-0 cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground p-1 inline-flex items-center justify-center rounded hover:bg-muted/80"
                                      title="Dra för att ändra projektordning"
                                      aria-label="Dra för att ändra projektordning"
                                    >
                                      <GripVertical className="h-4 w-4" />
                                    </button>
                                    {proj?.name ? <ProjectHoverLabel projectId={projectId} /> : projectLabel(projectId)}
                                  </span>
                                  {projectTimeLabel(proj) && (
                                    <CostBadge status={proj?.is_capex ? 'warning' : 'info'}>{projectTimeLabel(proj)}</CostBadge>
                                  )}
                                  {!proj?.is_capex && proj?.economic_project_number && (
                                    <Badge variant="outline" className="font-mono text-[10px]">#{proj.economic_project_number}</Badge>
                                  )}
                                  <span className="text-xs font-normal text-muted-foreground">
                                    ({activityCount} {activityCount === 1 ? 'aktivitet' : 'aktiviteter'}{isCollapsed ? ' – expandera för att rapportera' : ''})
                                  </span>
                                </span>
                              </td>
                              <td colSpan={days.length} className="p-2 text-right text-xs text-muted-foreground">
                                {isCollapsed ? 'Klicka för att expandera' : 'Klicka för att komprimera'}
                              </td>
                              <td className="p-2 text-right mono font-semibold">{formatNumber(projectWeekTotal, 2)}</td>
                              <td colSpan={2}></td>
                            </tr>
                          );
                        }
                      }

                      // Sektionshuvud för all frånvaro (kan komprimeras/expanderas)
                      const absenceSectionStart = row.is_absence && (prev === null || !prev.is_absence);
                      const allAbsenceRows = rows.filter(r => r.is_absence);
                      const canCollapseAbsenceSection = allAbsenceRows.length > 0;
                      const isAbsenceSectionCollapsed = canCollapseAbsenceSection && collapsedAbsences.has('__absence_section__');

                      if (absenceSectionStart && canCollapseAbsenceSection) {
                        const absenceSectionTotal = allAbsenceRows.reduce((s, r) => s + days.reduce((s2, d) => {
                          const date = fmt(d);
                          const pendKey = `${r.key}::${date}`;
                          return s2 + (pendKey in pending ? pending[pendKey] : Number(r.cells[date]?.hours ?? 0));
                        }, 0), 0);
                        const absenceRowCount = allAbsenceRows.length;

                        nodes.push(
                          <tr
                            key="group:absence:section"
                            draggable={false}
                            onClick={() => toggleAbsenceCollapsed('__absence_section__')}
                            className={cn(
                              'border-b bg-muted hover:bg-muted/80 italic cursor-pointer',
                              sectionBoundary && 'border-t-2 border-t-foreground/40',
                            )}
                          >
                            <td className="p-1 align-middle text-center">
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); toggleAbsenceCollapsed('__absence_section__'); }}
                                className="p-1 inline-flex items-center justify-center rounded hover:bg-muted/80"
                                aria-label={isAbsenceSectionCollapsed ? 'Expandera frånvaro' : 'Komprimera frånvaro'}
                              >
                                {isAbsenceSectionCollapsed
                                  ? <ChevronRight className="h-4 w-4 inline" />
                                  : <ChevronDown className="h-4 w-4 inline" />}
                              </button>
                            </td>
                            <td className="p-2 align-middle font-bold italic" colSpan={3}>
                              <span className="inline-flex items-center gap-2 flex-wrap">
                                Frånvaro
                                <span className="text-xs font-normal text-muted-foreground">
                                  ({absenceRowCount} {absenceRowCount === 1 ? 'rad' : 'rader'}{isAbsenceSectionCollapsed ? ' – expandera för att rapportera' : ''})
                                </span>
                              </span>
                            </td>
                            <td colSpan={days.length} className="p-2 text-right text-xs text-muted-foreground">
                              {isAbsenceSectionCollapsed ? 'Klicka för att expandera' : 'Klicka för att komprimera'}
                            </td>
                            <td className="p-2 text-right mono font-semibold">{formatNumber(absenceSectionTotal, 2)}</td>
                            <td colSpan={2}></td>
                          </tr>
                        );
                      }

                      if (row.is_absence ? isAbsenceSectionCollapsed : isCollapsed) return nodes;
                      nodes.push(
                        <tr
                          key={row.key}
                          draggable={false}
                          onDragOver={(e) => {
                            if (!isSingleActivityProject || !draggingKey || draggingKey === projectId) return;
                            e.preventDefault();
                            if (dragOverKey !== projectId) setDragOverKey(projectId);
                          }}
                          onDragLeave={() => {
                            if (!isSingleActivityProject) return;
                            if (dragOverKey === projectId) setDragOverKey(null);
                          }}
                          onDrop={(e) => {
                            if (!isSingleActivityProject) return;
                            e.preventDefault();
                            if (draggingKey && draggingKey !== projectId) {
                              reorderProjects(draggingKey, projectId);
                            }
                            setDraggingKey(null);
                            setDragOverKey(null);
                          }}
                          className={cn(
                            'border-b hover:bg-muted/50 transition-colors',
                            idx % 2 === 1 && 'bg-muted/30',
                            sectionBoundary && !(row.is_absence && canCollapseAbsenceSection) && 'border-t-2 border-t-foreground/40',
                            row.is_absence && 'bg-absence text-absence-foreground',
                            markedForRemoval && 'opacity-50 line-through bg-destructive/5',
                            isSingleActivityProject && draggingKey === projectId && 'opacity-40',
                            isSingleActivityProject && dragOverKey === projectId && draggingKey !== projectId && 'bg-primary/10',
                          )}
                        >
                          <td className="p-1 align-middle text-center">
                            {/* Flytthandtag för enaktivitetsprojekt finns nu i projektnamnscellen */}
                          </td>
                          <td className={cn("p-2 align-middle", isSingleActivityProject ? "font-bold italic" : "font-medium")}>
                            {(() => {
                              const proj = row.project_id ? projectMetadata.find(p => p.id === row.project_id) : null;
                              const capexBadge = projectTimeLabel(proj) ? (
                                <CostBadge status={proj?.is_capex ? 'warning' : 'info'}>{projectTimeLabel(proj)}</CostBadge>
                              ) : null;
                              const numBadge = !proj?.is_capex && proj?.economic_project_number ? (
                                <Badge variant="outline" className="ml-2 align-middle font-mono text-[10px]">#{proj.economic_project_number}</Badge>
                              ) : null;
                              const dragHandle = isSingleActivityProject ? (
                                <button
                                  type="button"
                                  draggable
                                  onClick={(e) => e.stopPropagation()}
                                  onDragStart={(e) => {
                                    setDraggingKey(projectId);
                                    e.dataTransfer.effectAllowed = 'move';
                                    try { e.dataTransfer.setData('text/plain', projectId); } catch {}
                                  }}
                                  onDragEnd={() => { setDraggingKey(null); setDragOverKey(null); }}
                                  className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground p-1 inline-flex items-center justify-center rounded hover:bg-muted/80"
                                  title="Dra för att ändra projektordning"
                                  aria-label="Dra för att ändra projektordning"
                                >
                                  <GripVertical className="h-4 w-4" />
                                </button>
                              ) : null;
                              return editableRow ? (
                                <div className="flex items-center gap-2">
                                  {dragHandle}
                                  {renderProjectPicker(row, canCollapse)}
                                  {capexBadge}
                                  {numBadge}
                                </div>
                              ) : row.is_absence ? (
                                canCollapseAbsenceSection ? (
                                  <span className="text-muted-foreground text-sm">—</span>
                                ) : (
                                  <span>Frånvaro</span>
                                )
                              ) : canCollapse ? (
                                <span className="text-muted-foreground text-sm">—</span>
                              ) : (
                                <span className="inline-flex items-center gap-2 flex-wrap">
                                  <span className="inline-flex items-center gap-2">
                                    {dragHandle}
                                    <ProjectHoverLabel projectId={row.project_id} />
                                  </span>
                                  {capexBadge}
                                  {numBadge}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="p-2 align-middle text-muted-foreground">
                            {editableRow ? (
                              renderActivityPicker(row)
                              ) : row.is_absence
                                ? absenceReasonLabel(row.absence_reason_id)
                                : <ActivityHoverLabel activityId={row.activity_id} />}
                          </td>
                          <td className="p-2 align-middle text-muted-foreground">
                            {row.is_absence ? null : renderTimeTypePicker(row, rowLocked || hasAnyEntries)}
                          </td>
                          {days.map(d => {
                            const date = fmt(d);
                            const cell = row.cells[date];
                            const rowReady = row.is_absence
                              ? !!row.absence_reason_id
                              : (!!row.project_id && !!row.activity_id);
                            const locked = cell?.status === 'approved' || !rowReady || markedForRemoval;
                            const pendKey = `${row.key}::${date}`;
                            return (
                              <td key={date} className={cn('p-1 align-middle', isOffDay(d) && 'bg-muted/60', isSameDay(d, new Date()) && 'bg-primary/5 border-x-2 border-primary')}>
                                <CellInput
                                  value={cell ? Number(cell.hours) : 0}
                                  status={cell?.status}
                                  disabled={locked}
                                  onLive={(n) => setPending(p => {
                                    const saved = cell ? Number(cell.hours) : 0;
                                    if (n === saved) {
                                      if (!(pendKey in p)) return p;
                                      const c = { ...p }; delete c[pendKey]; return c;
                                    }
                                    if (p[pendKey] === n) return p;
                                    return { ...p, [pendKey]: n };
                                  })}
                                  onCommit={(v) => setCellValue(row, date, v)}
                                />
                              </td>
                            );
                          })}
                          <td className="p-2 text-right mono font-semibold">{formatNumber(rowTotal, 2)}</td>
                          <td className="p-1 text-center">
                            {renderNoteButton(row, markedForRemoval)}
                          </td>
                          <td className="p-1 text-center">
                            {markedForRemoval ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => undoRemoveRow(row.key)}
                                title="Ångra borttagning"
                                aria-label="Ångra borttagning"
                              >
                                <Undo2 className="h-3 w-3" />
                              </Button>
                            ) : !rowLocked && (
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeRow(row)} aria-label={`Ta bort raden ${projectLabel(row.project_id)}, ${activityLabel(row.activity_id)}`}>
                                <Trash2 className="h-3 w-3 text-destructive" />
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                      return nodes;
                    })}
                  </tbody>
                  {rows.length > 0 && (
                    <tfoot>
                      <tr className="border-t bg-muted/40 font-semibold">
                        <td className="p-2" colSpan={4}>
                          <button
                            type="button"
                            onClick={() => {
                              setTotalsExpanded(v => {
                                const nv = !v;
                                if (user) {
                                  try { localStorage.setItem(`totals_expanded:${user.id}`, nv ? '1' : '0'); } catch { /* ignore */ }
                                  persistUiPrefs({ totals_expanded: nv });
                                }
                                return nv;
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded hover:bg-muted/60 px-1 -mx-1"
                            aria-label={totalsExpanded ? 'Komprimera total' : 'Expandera total'}
                          >
                            {totalsExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            <span>Total</span>
                          </button>
                        </td>
                        {days.map(d => {
                          const dt = totals.perDay[fmt(d)] ?? 0;
                          const wknd = isOffDay(d);
                          const today = isSameDay(d, new Date());
                          return (
                            <td
                              key={d.toISOString()}
                              className={cn(
                                'p-2 text-center mono',
                                wknd && 'bg-muted',
                                today && 'bg-primary/10 border-x-2 border-b-2 border-primary text-primary',
                                dt > 16 && 'text-destructive',
                              )}
                            >
                              {formatNumber(dt, 2)}
                            </td>
                          );
                        })}
                        <td className="p-2 text-right mono">{formatNumber(totals.week, 2)}</td>
                        <td></td>
                        <td></td>
                      </tr>
                      {totalsExpanded && (<>
                      <tr className="bg-muted/20 text-muted-foreground text-xs">
                        <td className="p-2" colSpan={4}>Ordinarie arbetstid obeaktad ev frånvaro</td>
                        {days.map(d => {
                          const expected = expectedHoursForDay(d);
                          const wknd = isOffDay(d);
                          return (
                            <td
                              key={d.toISOString()}
                              className={cn('p-2 text-center mono', wknd && 'bg-muted')}
                            >
                              {formatNumber(expected, 2)}
                            </td>
                          );
                        })}
                        <td className="p-2 text-right mono">
                          {formatNumber(days.reduce((s, d) => s + expectedHoursForDay(d), 0))}
                        </td>
                        <td></td>
                        <td></td>
                      </tr>
                      <tr className="bg-muted/20 text-muted-foreground text-xs">
                        <td className="p-2" colSpan={4}>Ordinarie arbetstid nedsatt med registrerad frånvaro</td>
                        {days.map(d => {
                          const expected = expectedHoursForDayWithAbsence(d);
                          const wknd = isOffDay(d);
                          return (
                            <td
                              key={d.toISOString()}
                              className={cn('p-2 text-center mono', wknd && 'bg-muted')}
                            >
                              {formatNumber(expected, 2)}
                            </td>
                          );
                        })}
                        <td className="p-2 text-right mono">{formatNumber(expectedWeekHours, 2)}</td>
                        <td></td>
                        <td></td>
                      </tr>
                      </>)}
                    </tfoot>
                  )}
                </table>
                )}
                {rows.length > 0 ? (() => {
                  const hasUnsaved = saving || Object.keys(pending).length > 0 || pendingRemovals.size > 0 || dirty;
                  const unsavedMsg = saving
                    ? 'Osparade ändringar – vänta tills sparning är klar.'
                    : 'Osparade ändringar – tryck Spara innan du skickar in veckan.';
                  return (
                    <div className="flex flex-wrap justify-between items-center gap-3 mt-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={addBlankRow}
                        className="gap-2 text-muted-foreground hover:text-foreground"
                      >
                        <Plus className="h-4 w-4" /> Lägg till rad
                      </Button>
                      <div className="flex items-center gap-3">
                        {hasUnsaved && (
                          <span className="text-xs text-warning">{unsavedMsg}</span>
                        )}
                        {weekStatuses.has('approved') && entries.every(e => e.status === 'approved') && (
                          <span className="text-xs text-success">Veckan är godkänd</span>
                        )}
                        {(() => {
                          const hasSubmittable = entries.some(e => e.status === 'draft' || e.status === 'returned');
                          const allSubmitted = entries.length > 0 && entries.every(e => e.status === 'submitted');
                          const allApproved = entries.length > 0 && entries.every(e => e.status === 'approved');
                          const disabled = hasUnsaved || !hasSubmittable || allApproved || allSubmitted;
                          return (
                            <Button
                              onClick={submitWeek}
                              disabled={disabled}
                              className="gap-2"
                              title={allSubmitted ? 'Veckan är redan inskickad' : undefined}
                            >
                              <Send className="h-4 w-4" /> {allSubmitted ? 'Vecka inskickad' : 'Skicka in vecka'}
                            </Button>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })() : (
                  <div className="flex justify-start mt-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={addBlankRow}
                      className="gap-2 text-muted-foreground hover:text-foreground"
                    >
                      <Plus className="h-4 w-4" /> Lägg till rad
                    </Button>
                  </div>
                )}
                {saving && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-2">
                    <Loader2 className="h-3 w-3 animate-spin" /> Sparar…
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}

function CellInput({
  value, status, disabled, onCommit, onLive,
}: {
  value: number;
  status?: string;
  disabled?: boolean;
  onCommit: (v: string) => void;
  onLive?: (n: number) => void;
}) {
  const [local, setLocal] = useState(value === 0 ? '' : String(value).replace('.', ','));
  useEffect(() => { setLocal(value === 0 ? '' : String(value).replace('.', ',')); }, [value]);

  return (
    <Input
      type="text"
      inputMode="decimal"
      value={local}
      disabled={disabled}
      onChange={(e) => {
        const raw = e.target.value;
        setLocal(raw);
        if (onLive) {
          const n = Number(raw.trim().replace(',', '.'));
          onLive(Number.isFinite(n) && n >= 0 ? n : 0);
        }
      }}
      onBlur={() => onCommit(local)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') setLocal(value === 0 ? '' : String(value).replace('.', ','));
      }}
      placeholder="0"
      className={cn(
        'h-9 text-center mono px-1',
        status === 'submitted' && 'border-warning/40 bg-warning/5',
        status === 'approved' && 'border-success/40 bg-success/5',
      )}
    />
  );
}

function RowNoteEditor({ initial, onSave }: { initial: string; onSave: (v: string) => Promise<void> | void }) {
  const [local, setLocal] = useState(initial);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setLocal(initial); }, [initial]);

  async function handleSave() {
    setSaving(true);
    try {
      await onSave(local);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2">
      <Label className="text-xs text-muted-foreground">Kommentar för raden (denna vecka)</Label>
      <Textarea
        rows={4}
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        placeholder="Skriv en kommentar..."
      />
      <div className="flex justify-end gap-2">
        {initial && (
          <Button
            variant="ghost"
            size="sm"
            disabled={saving}
            onClick={() => { setLocal(''); onSave(''); }}
          >
            Ta bort
          </Button>
        )}
        <Button size="sm" onClick={handleSave} disabled={saving || local === initial}>
          {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Spara'}
        </Button>
      </div>
    </div>
  );
}

function DayHoursInput({
  value, status, disabled, label, onCommit, onLive,
}: {
  value: number;
  status?: string;
  disabled?: boolean;
  label: string;
  onCommit: (v: string) => void;
  onLive: (n: number) => void;
}) {
  const [local, setLocal] = useState(formatHoursInput(value));
  // Follow changes made by the plus and minus buttons without disturbing text being typed (e.g. "7,").
  useEffect(() => {
    setLocal(previous => (parseHoursInput(previous) === value ? previous : formatHoursInput(value)));
  }, [value]);

  return (
    <Input
      type="text"
      inputMode="decimal"
      aria-label={label}
      value={local}
      disabled={disabled}
      onChange={(e) => {
        const raw = e.target.value;
        setLocal(raw);
        const parsed = parseHoursInput(raw);
        if (parsed !== null) onLive(parsed);
      }}
      onBlur={() => {
        onCommit(local);
        if (parseHoursInput(local) === null) setLocal(formatHoursInput(value));
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
      placeholder="0"
      className={cn(
        'h-10 text-center mono px-1',
        status === 'submitted' && 'border-warning/40 bg-warning/5',
        status === 'approved' && 'border-success/40 bg-success/5',
      )}
    />
  );
}
