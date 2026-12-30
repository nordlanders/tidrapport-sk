import { mappedActivityType } from '@/lib/service-type-mappings-service';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Plus, Pencil, Trash2, FolderKanban } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { isValidPobNumber } from '@/lib/project-billing';
import {
  PROJECT_TYPES, PROJECT_TYPE_LABELS, assignmentChanges, canAssignProject, canManageProjectType, filterProjects, isObjectProjectType, parseProjectStatusFilter, parseProjectTypeFilter, projectTypeLabel,
} from '@/lib/project-filter';
import type { ProjectFilters } from '@/lib/project-filter';
import { getProjectToday, isProjectActive, resolveProjectActive, resolveProjectEndDate } from '@/lib/project-dates';
import { deactivateProject, deleteProject, fetchAssignableUsers, fetchProjectBudgetUsage, fetchProjectCustomers, fetchProjects } from '@/lib/projects-service';
import { useAuth } from '@/hooks/useAuth';
import { projectCostLabel, projectNumberFieldState, validateProjectCost } from '@/lib/project-cost-type';
import { ConfirmDialog, StatusBadge as CostBadge } from '@/design-system/sundsvall-design-system-e0288b';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { parseBudgetInput } from '@/lib/project-budget';
import { ProjectBudgetMeter } from '@/components/projects/project-budget-meter';
import { activityTypeLabel, fetchActivityTypes, selectableActivityTypes, validateProjectActivityType } from '@/lib/activity-types-service';
import { configurationItemLabel, fetchProjectConfigurationItems } from '@/lib/project-configuration-items-service';

interface Customer { id: string; name: string; }
interface User { id: string; full_name: string | null; email: string; }
interface Organization { id: string; name: string; }
interface Project {
  id: string; name: string; description: string | null; customer_id: string | null; active: boolean;
  is_public: boolean;
  restrict_activities: boolean;
  require_time_type: boolean;
  is_default: boolean;
  is_capex: boolean;
  economic_project_number: string | null;
  opex_project_number: string | null;
  linked_entity_type: string | null;
  object_number: string | null;
  pob_number: string | null;
  project_type: string | null;
  activity_type_id: string | null;
  configuration_item_id: string | null;
  created_at: string;
  created_by: string | null;
  created_by_name: string | null;
  ended_on: string | null;
  customer: { name: string } | null;
  members: { user_id: string }[];
  organizations: { organization_id: string }[];
  budget_hours: number | null;
  managers: { user_id: string }[];
}

const NO_TYPE = 'none';

export default function ProjectsPage() {
  const { toast } = useToast();
  const { isAdmin, user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [saving, setSaving] = useState(false);
  const [removingProject, setRemovingProject] = useState<Project | null>(null);
  const [removalAction, setRemovalAction] = useState<'delete' | 'deactivate'>('delete');
  const [removing, setRemoving] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [customerId, setCustomerId] = useState<string>('none');
  const [active, setActive] = useState(true);
  const [endDate, setEndDate] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [restrictActivities, setRestrictActivities] = useState(false);
  const [requireTimeType, setRequireTimeType] = useState(true);
  const [isDefault, setIsDefault] = useState(false);
  const [isCapex, setIsCapex] = useState(false);
  const [economicNumber, setEconomicNumber] = useState('');
  const [opexNumber, setOpexNumber] = useState('');
  const [objectNumber, setObjectNumber] = useState('');
  const [pobNumber, setPobNumber] = useState('');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [projectType, setProjectType] = useState<string>(NO_TYPE);
  const [activityTypeId, setActivityTypeId] = useState('none');
  const [configurationItemId, setConfigurationItemId] = useState('none');
  const activityTypes = useQuery({ queryKey: ['activity-types'], queryFn: fetchActivityTypes });
  const configurationItems = useQuery({ queryKey: ['project-configuration-items'], queryFn: fetchProjectConfigurationItems });
  const linkedEntityType = isObjectProjectType(projectType) ? projectType : '';
  const [organizationIds, setOrganizationIds] = useState<string[]>([]);
  const [managerIds, setManagerIds] = useState<string[]>([]);
  const [budgetInput, setBudgetInput] = useState('');
  const queryClient = useQueryClient();
  const budgetProjectIds = useMemo(() => projects.filter((p) => p.budget_hours != null).map((p) => p.id), [projects]);
  const { data: projectHours = {} } = useQuery({
    queryKey: ['project-hours', 'budget-usage', budgetProjectIds],
    queryFn: () => fetchProjectBudgetUsage(budgetProjectIds),
    enabled: budgetProjectIds.length > 0,
  });
  const userNames = useMemo(() => new Map(users.map((u) => [u.id, u.full_name || u.email])), [users]);
  const numberFields = projectNumberFieldState(opexNumber, economicNumber, linkedEntityType);

  const filters: ProjectFilters = useMemo(() => ({
    search: searchParams.get('q') ?? '',
    type: parseProjectTypeFilter(searchParams.get('type')),
    status: parseProjectStatusFilter(searchParams.get('status')),
    organizationId: searchParams.get('org') ?? 'all',
  }), [searchParams]);

  const filteredProjects = useMemo(
    () => filterProjects(
      projects.map((p) => ({
        ...p,
        customerName: p.customer?.name ?? null,
        organizationIds: p.organizations.map((o) => o.organization_id),
        isActive: isProjectActive(p.active, p.ended_on),
      })),
      filters,
    ),
    [projects, filters],
  );

  function setFilter(key: 'q' | 'type' | 'status' | 'org', value: string) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === '' || (key === 'status' ? value === 'active' : value === 'all')) next.delete(key); else next.set(key, value);
      return next;
    }, { replace: true });
  }

  function clearFilters() {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      ['q', 'type', 'status', 'org'].forEach((key) => next.delete(key));
      return next;
    }, { replace: true });
  }

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
    const [pData, cData, uData, { data: oData }] = await Promise.all([
      fetchProjects(),
      fetchProjectCustomers(),
      fetchAssignableUsers(),
      supabase.from('organizations').select('id, name').order('name'),
    ]);
    // Line managers cannot read the customer register itself, only the names.
    const customerNames = new Map(cData.map((c) => [c.id, c.name]));
    setProjects((pData ?? []).map((p) => {
      const customerName = p.customer?.name ?? (p.customer_id ? customerNames.get(p.customer_id) : undefined);
      return { ...p, customer: customerName ? { name: customerName } : null };
    }));
    setCustomers(cData);
    setUsers(uData);
    setOrganizations(oData ?? []);
    } catch {
      toast({ title: 'Projektlistan kunde inte hämtas', description: 'Ladda om sidan och försök igen.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setActivityTypeId('none');
    setConfigurationItemId('none');
    setObjectNumber('');
    setOpexNumber('');
    setEditing(null);
    setEndDate('');
    setName(''); setDescription(''); setCustomerId('none'); setActive(true); setIsPublic(false); setRestrictActivities(false); setRequireTimeType(true); setIsDefault(false); setIsCapex(false); setEconomicNumber(''); setPobNumber(''); setMemberIds([]); setProjectType(NO_TYPE); setOrganizationIds([]); setManagerIds([]); setBudgetInput('');
    setDialogOpen(true);
  }

  function openEdit(p: Project) {
    setActivityTypeId(p.activity_type_id ?? 'none');
    setConfigurationItemId(p.configuration_item_id ?? 'none');
    setObjectNumber(p.object_number ?? '');
    setEditing(p);
    setName(p.name);
    setDescription(p.description ?? '');
    setCustomerId(p.customer_id ?? 'none');
    setActive(isProjectActive(p.active, p.ended_on));
    setEndDate(p.ended_on ?? '');
    setIsPublic(p.is_public);
    setRestrictActivities(p.restrict_activities);
    setRequireTimeType(p.require_time_type);
    setIsDefault(p.is_default);
    setIsCapex(p.is_capex);
    setEconomicNumber(p.economic_project_number ?? '');
    setOpexNumber(p.opex_project_number ?? '');
    setPobNumber(p.pob_number ?? '');
    setMemberIds(p.members.map(m => m.user_id));
    setProjectType(p.project_type ?? NO_TYPE);
    setOrganizationIds(p.organizations.map(o => o.organization_id));
    setManagerIds(p.managers.map(m => m.user_id));
    setBudgetInput(p.budget_hours == null ? '' : String(p.budget_hours).replace('.', ','));
    setDialogOpen(true);
  }

  const canAssign = canAssignProject(editing, user?.id, isAdmin);
  const assignmentHint = canAssign ? null : (
    <p className="text-small text-dark-secondary">Du kan bara ändra detta på projekt som du själv har skapat eller är projektledare för. Kontakta en administratör.</p>
  );

  async function save() {
    if (!name.trim()) { toast({ title: 'Namn krävs', variant: 'destructive' }); return; }
    const activityTypeError = validateProjectActivityType(activityTypeId);
    if (activityTypeError) {
      toast({ title: 'Aktivitetstyp krävs', description: activityTypeError, variant: 'destructive' });
      return;
    }
    const econ = economicNumber.trim();
    const costError = validateProjectCost({ is_capex: isCapex, economic_project_number: econ || null, opex_project_number: opexNumber.trim() || null, linked_entity_type: linkedEntityType || null, object_number: objectNumber || null });
    if (costError) { toast({ title: 'Kontrollera projektnumren', description: costError, variant: 'destructive' }); return; }
    if (econ && !/^[0-9]{5}$/.test(econ)) {
      toast({ title: 'Ogiltigt projektnummer', description: 'Projektnumret måste bestå av exakt 5 siffror.', variant: 'destructive' });
      return;
    }
    if (isCapex && econ && !econ.startsWith('9')) {
      toast({ title: 'CAPEX-projekt', description: 'CAPEX-projektnummer måste börja med 9.', variant: 'destructive' });
      return;
    }
    const pob = pobNumber.trim();
    if (pob && !isValidPobNumber(pob)) {
      toast({ title: 'Ogiltigt POB-nummer', description: 'POB-numret får bara innehålla siffror och måste vara minst 7 siffror långt.', variant: 'destructive' });
      return;
    }
    const budget = parseBudgetInput(budgetInput);
    if (budget === undefined) {
      toast({ title: 'Ogiltig timbudget', description: 'Ange timbudgeten som ett tal större än noll, till exempel 250 eller 37,5. Lämna fältet tomt om projektet saknar budget.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        budget_hours: budget,
        name: name.trim(),
        description: description.trim() || null,
        customer_id: customerId === 'none' ? null : customerId,
        active: resolveProjectActive(active, endDate),
        ended_on: resolveProjectEndDate(active, endDate),
        is_public: isPublic,
        restrict_activities: restrictActivities,
        require_time_type: requireTimeType,
        is_default: isDefault,
        is_capex: isCapex,
        economic_project_number: econ || null,
        opex_project_number: opexNumber.trim() || null,
        linked_entity_type: linkedEntityType || null,
        object_number: linkedEntityType ? objectNumber : null,
        pob_number: pob || null,
        project_type: projectType === NO_TYPE ? null : projectType,
        activity_type_id: activityTypeId === 'none' ? null : activityTypeId,
        configuration_item_id: configurationItemId === 'none' ? null : configurationItemId,
      };
      let projectId: string;
      if (editing) {
        const { error } = await supabase.from('projects').update(payload).eq('id', editing.id);
        if (error) throw error;
        projectId = editing.id;
      } else {
        const { data, error } = await supabase.from('projects').insert(payload).select('id').single();
        if (error) throw error;
        projectId = data!.id;
      }
      // Write only what changed, so saving other fields never removes or re-grants access.
      if (canAssign) {
        const members = assignmentChanges(editing?.members.map(m => m.user_id) ?? [], isPublic ? [] : memberIds);
        const orgs = assignmentChanges(editing?.organizations.map(o => o.organization_id) ?? [], isPublic ? [] : organizationIds);
        const managers = assignmentChanges(editing?.managers.map(m => m.user_id) ?? [], managerIds);
        const writes = [
          members.removed.length ? supabase.from('project_members').delete().eq('project_id', projectId).in('user_id', members.removed) : null,
          orgs.removed.length ? supabase.from('project_organizations').delete().eq('project_id', projectId).in('organization_id', orgs.removed) : null,
          managers.removed.length ? supabase.from('project_managers').delete().eq('project_id', projectId).in('user_id', managers.removed) : null,
          members.added.length ? supabase.from('project_members').insert(members.added.map(user_id => ({ project_id: projectId, user_id }))) : null,
          orgs.added.length ? supabase.from('project_organizations').insert(orgs.added.map(organization_id => ({ project_id: projectId, organization_id }))) : null,
          managers.added.length ? supabase.from('project_managers').insert(managers.added.map(user_id => ({ project_id: projectId, user_id }))) : null,
        ];
        for (const write of writes) {
          if (!write) continue;
          const { error: writeError } = await write;
          if (writeError) throw writeError;
        }
      }
      void queryClient.invalidateQueries({ queryKey: ['project-hours'] });
      toast({ title: editing ? 'Projekt uppdaterat' : 'Projekt skapat' });
      setDialogOpen(false);
      load();
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : typeof e === 'object' && e !== null && 'message' in e ? String(e.message) : 'Projektet kunde inte sparas.';
      toast({ title: 'Fel', description: message, variant: 'destructive' });
    } finally { setSaving(false); }
  }

  async function confirmRemoval() {
    if (!removingProject || removing) return;
    setRemoving(true);
    try {
      if (removalAction === 'deactivate') {
        await deactivateProject(removingProject.id, getProjectToday());
      } else {
        await deleteProject(removingProject.id);
      }
      toast({ title: removalAction === 'deactivate' ? 'Projektet inaktiverat' : 'Borttaget' });
      setRemovingProject(null);
      void queryClient.invalidateQueries({ queryKey: ['project-hours'] });
      await load();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : 'Projektet kunde inte tas bort.';
      if (removalAction === 'delete' && typeof error === 'object' && error !== null && 'code' in error && error.code === '23503') {
        setRemovalAction('deactivate');
      } else {
        toast({ title: 'Fel', description: message, variant: 'destructive' });
      }
    } finally {
      setRemoving(false);
    }
  }

  return (
    <ProtectedPage requireManagerOrAdmin>
      <div className="space-y-6 fade-in">
        <div>
          <h1 className="text-h1-sm">Projekt</h1>
          <p className="text-muted-foreground mt-1">Hantera projekt och medlemmar</p>
          {!isAdmin && <p className="text-small text-dark-secondary mt-1">Gemensamma projekt underhålls av administratörer och kan inte ändras här.</p>}
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FolderKanban className="h-5 w-5 text-primary" />
                {filters.status === 'active' ? 'Aktiva projekt' : filters.status === 'ended' ? 'Avslutade projekt' : 'Alla projekt'}
              </CardTitle>
              <CardDescription>
                {`${filteredProjects.length} av ${projects.length} projekt`}
              </CardDescription>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={openCreate} className="gap-2">
                  <Plus className="h-4 w-4" /> Nytt projekt
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-[var(--sk-screens-sm)] max-h-screen overflow-y-auto font-sans">
                <DialogHeader>
                  <DialogTitle className="font-header text-h2-sm">{editing ? 'Redigera projekt' : 'Nytt projekt'}</DialogTitle>
                  <DialogDescription>Fyll i projektets uppgifter.</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <label className="sk-form-label font-normal" htmlFor="p-name">Namn</label>
                    <input className="sk-form-input sk-form-input-md w-full" id="p-name" value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <label className="sk-form-label font-normal" htmlFor="p-desc">Beskrivning</label>
                    <textarea className="sk-form-input sk-form-input-md sk-form-input-textarea w-full" id="p-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <label className="sk-form-label font-normal" htmlFor="p-cust">Kund</label>
                    <select id="p-cust" className="sk-form-select sk-form-select-md font-normal w-full" value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
                      <option value="none">Ingen kund</option>
                      {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="flex flex-col gap-[var(--sk-spacing-8)]">
                    <label className="sk-form-label font-normal" htmlFor="p-activity-type">Aktivitetstyp</label>
                    <select id="p-activity-type" required aria-required="true" className="sk-form-select sk-form-select-md font-normal w-full" value={activityTypeId}
                      disabled={activityTypes.isPending || Boolean(activityTypes.error)} aria-describedby="p-activity-type-help" onChange={(event) => setActivityTypeId(event.target.value)}>
                      <option value="none" disabled>Välj aktivitetstyp</option>
                      {activityTypeId !== 'none' && !activityTypes.data?.some((item) => item.id === activityTypeId) && <option value={activityTypeId}>Nuvarande aktivitetstyp</option>}
                      {!isAdmin && activityTypes.data?.some((item) => item.id === activityTypeId && item.is_hidden) && <option value={activityTypeId} disabled>Nuvarande aktivitetstyp – endast administratörer</option>}
                      {selectableActivityTypes(activityTypes.data ?? [], isAdmin).map((item) => <option key={item.id} value={item.id}>{activityTypeLabel(item)}{item.is_hidden ? ' – dold' : ''}</option>)}
                    </select>
                    <p id="p-activity-type-help" className="text-small text-dark-secondary">Obligatoriskt. Välj aktivitetstyp innan projektet sparas. Registret underhålls av administratörer under Konfigurationsdata → Aktivitetstyper.</p>
                    {activityTypes.isSuccess && activityTypes.data.length === 0 && <p role="alert">Inga aktivitetstyper finns ännu. En administratör behöver skapa en aktivitetstyp innan projekt kan sparas.</p>}
                    {activityTypes.error && <p role="alert">Aktivitetstyperna kunde inte hämtas. <button type="button" className="sk-btn sk-btn-sm sk-btn-secondary" onClick={() => { void activityTypes.refetch(); }}>Försök igen</button></p>}
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="sk-form-label font-normal" htmlFor="p-active">Aktivt</label>
                    <Switch id="p-active" checked={active} onCheckedChange={(value) => {
                      setActive(value);
                      setEndDate(value ? '' : getProjectToday());
                    }} />
                  </div>
                  <div>
                    <label className="sk-form-label font-normal" htmlFor="p-created">Skapandedatum</label>
                    <input className="sk-form-input sk-form-input-md w-full" id="p-created" value={editing ? getProjectToday(new Date(editing.created_at)) : 'Sätts automatiskt när projektet sparas'} readOnly />
                  </div>
                  <div>
                    <p className="text-small text-dark-secondary">Skapad av: {editing ? editing.created_by_name ?? 'Okänd (äldre projekt)' : 'Registreras automatiskt när projektet sparas'}</p>
                  </div>
                  <div>
                    <label className="sk-form-label font-normal" htmlFor="p-ended">Avslutsdatum</label>
                    <input className="sk-form-input sk-form-input-md w-full" id="p-ended" type="date" value={endDate} onChange={(e) => {
                      setEndDate(e.target.value);
                      setActive(resolveProjectActive(active, e.target.value));
                    }} aria-describedby="p-ended-help" />
                    <p id="p-ended-help" className="text-small text-dark-secondary">Ett framtida datum planerar avslutet. Projektet är aktivt fram till avslutsdatumet och avslutas då automatiskt. När projektet inaktiveras utan datum sätts dagens datum.</p>
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                    <div className="space-y-0.5">
                      <label className="sk-form-label font-normal" htmlFor="p-public">Öppet för alla användare</label>
                      <p className="text-small text-dark-secondary">
                        Alla nuvarande och framtida användare kan rapportera tid på projektet.
                      </p>
                    </div>
                    <Switch id="p-public" checked={isPublic} onCheckedChange={setIsPublic} />
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                    <div className="space-y-0.5">
                      <label className="sk-form-label font-normal" htmlFor="p-restrict">Endast egna aktiviteter</label>
                      <p className="text-small text-dark-secondary">
                        När detta är på visas bara aktiviteter som specifikt kopplats till projektet i tidsregistreringen – generiska aktiviteter exkluderas.
                      </p>
                    </div>
                    <Switch id="p-restrict" checked={restrictActivities} onCheckedChange={setRestrictActivities} />
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                    <div className="space-y-0.5">
                      <label className="sk-form-label font-normal" htmlFor="p-require-tt">Kräv val av tidstyp</label>
                      <p className="text-small text-dark-secondary">
                        När detta är av visas ingen tidstyp-väljare i tidsregistreringen för projektet – all tid sparas som normaltid.
                      </p>
                    </div>
                    <Switch id="p-require-tt" checked={requireTimeType} onCheckedChange={setRequireTimeType} />
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                    <div className="space-y-0.5">
                      <label className="sk-form-label font-normal" htmlFor="p-default">Visa som standardrad för alla</label>
                      <p className="text-small text-dark-secondary">
                        Projektet läggs automatiskt till som en rad i tidsregistreringen för alla användare varje vecka.
                      </p>
                    </div>
                    <Switch id="p-default" checked={isDefault} onCheckedChange={setIsDefault} />
                  </div>
                  <fieldset className="flex flex-col gap-[var(--sk-spacing-12)]" aria-describedby="p-number-help">
                    <legend className="sk-form-label font-normal">Projektnummer</legend>
                    {linkedEntityType && <div className="flex flex-col gap-[var(--sk-spacing-6)]">
                      <label className="sk-form-label text-small font-normal" htmlFor="p-object">Objektnummer</label>
                      <input id="p-object" className="sk-form-input sk-form-input-md w-full" inputMode="numeric" maxLength={7}
                        required value={objectNumber} aria-describedby="p-object-help"
                        onChange={(event) => setObjectNumber(event.target.value.replace(/\D/g, '').slice(0, 7))} />
                      <p id="p-object-help" className="text-small text-dark-secondary">Obligatoriskt. Exakt sju siffror, även inledande nollor behålls.</p>
                    </div>}
                    <p id="p-number-help" className="text-small text-dark-secondary">{linkedEntityType ? 'Detta befintliga projekt använder objektnummer. OPEX och CAPEX kan inte anges för projektet.' : 'Ange OPEX eller CAPEX. När du skriver i ett fält låses det andra. Töm numret för att byta typ. Behövs båda typerna ska du skapa två olika projekt.'}</p>
                    <div className="grid md:grid-cols-2 gap-[var(--sk-spacing-16)]">
                      <div className="flex flex-col gap-[var(--sk-spacing-6)]">
                        <label className="sk-form-label text-small font-normal" htmlFor="p-opex">OPEX-projektnummer</label>
                        <input className="sk-form-input sk-form-input-md w-full" id="p-opex" inputMode="numeric" maxLength={5} value={opexNumber}
                          disabled={numberFields.opexDisabled}
                          onChange={(event) => {
                            setOpexNumber(event.target.value.replace(/\D/g, '').slice(0, 5));
                            setIsCapex(false);
                          }}
                          aria-describedby="p-opex-help" />
                        <p id="p-opex-help" className="text-small text-dark-secondary">Valfritt. Fem siffror, börjar på 1.{linkedEntityType ? ' Låst för denna projekttyp.' : numberFields.opexDisabled ? ' Låst eftersom CAPEX-numret är ifyllt.' : ''}</p>
                      </div>
                      <div className="flex flex-col gap-[var(--sk-spacing-6)]">
                        <label className="sk-form-label text-small font-normal" htmlFor="p-econ">CAPEX-projektnummer</label>
                        <input className="sk-form-input sk-form-input-md w-full" id="p-econ" inputMode="numeric" maxLength={5} value={economicNumber}
                          disabled={numberFields.capexDisabled}
                          onChange={(event) => {
                            const number = event.target.value.replace(/\D/g, '').slice(0, 5);
                            setEconomicNumber(number);
                            setIsCapex(Boolean(number));
                          }}
                          aria-describedby="p-capex-help" />
                        <p id="p-capex-help" className="text-small text-dark-secondary">Valfritt. Fem siffror, börjar på 9.{linkedEntityType ? ' Låst för denna projekttyp.' : numberFields.capexDisabled ? ' Låst eftersom OPEX-numret är ifyllt.' : ''}</p>
                      </div>
                    </div>
                  </fieldset>
                  <div className="flex flex-col gap-[var(--sk-spacing-6)]">
                    <label className="sk-form-label font-normal" htmlFor="p-configuration-item">Objekt eller CI</label>
                    <select id="p-configuration-item" className="sk-form-select sk-form-select-md font-normal w-full" value={configurationItemId}
                      disabled={configurationItems.isPending || Boolean(configurationItems.error)} aria-describedby="p-configuration-item-help"
                      onChange={(event) => {
                        const id = event.target.value;
                        setConfigurationItemId(id);
                        const mapped = mappedActivityType(configurationItems.data?.find(item => item.id === id), isAdmin);
                        if (mapped) setActivityTypeId(mapped);
                      }}>
                      <option value="none">Ingen koppling</option>
                      {configurationItemId !== 'none' && !configurationItems.data?.some((item) => item.id === configurationItemId) && <option value={configurationItemId}>Nuvarande objekt eller CI</option>}
                      {configurationItems.data?.map((item) => (
                        <option key={item.id} value={item.id} disabled={(!item.isActive || (!isAdmin && item.activityTypeHidden)) && item.id !== configurationItemId}>
                          {configurationItemLabel(item)}{!item.isActive ? ' – inaktiv' : ''}{!isAdmin && item.activityTypeHidden ? ' – endast administratörer' : ''}
                        </option>
                      ))}
                    </select>
                    <p id="p-configuration-item-help" className="text-small text-dark-secondary">Valfritt. Välj ett aktivt objekt eller CI från registret. Kopplingen visas i tidregistreringens projektinformation. Om tjänstetypen har en kopplad aktivitetstyp väljs den automatiskt när du väljer eller byter objekt.</p>
                    {configurationItems.isSuccess && configurationItems.data.length === 0 && <p className="text-small text-dark-secondary">Inga objekt eller CI finns ännu.</p>}
                    {configurationItems.error && <p role="alert">Objekt och CI kunde inte hämtas. <button type="button" className="sk-btn sk-btn-sm sk-btn-secondary" onClick={() => { void configurationItems.refetch(); }}>Försök igen</button></p>}
                  </div>
                  <div className="space-y-2">
                    <label className="sk-form-label font-normal" htmlFor="p-pob">POB-nummer</label>
                    <input className="sk-form-input sk-form-input-md w-full"
                      id="p-pob"
                      inputMode="numeric"
                      placeholder="Minst 7 siffror"
                      value={pobNumber}
                      onChange={(e) => setPobNumber(e.target.value.replace(/\D/g, ''))}
                    />
                    <p className="text-small text-dark-secondary">
                      Valfritt. Ange för projekt som ska debiteras – endast siffror, minst 7 stycken.
                      På ett projekt med POB-nummer går det bara att rapportera tid med debiterbara tidstyper.
                    </p>
                  </div>
                  <div className="flex flex-col gap-[var(--sk-spacing-6)]">
                    <label className="sk-form-label font-normal" htmlFor="p-budget">Timbudget</label>
                    <input id="p-budget" className="sk-form-input sk-form-input-md w-full" inputMode="decimal" value={budgetInput}
                      aria-describedby="p-budget-help" onChange={(event) => setBudgetInput(event.target.value)} />
                    <p id="p-budget-help" className="text-small text-dark-secondary">Valfritt. Antal timmar projektet får förbruka. Alla registrerade timmar räknas, och projektet varnar vid 80 % och när budgeten är överskriden.</p>
                  </div>
                  <div className="space-y-2">
                    <label className="sk-form-label font-normal">Projektledare</label>
                    <p className="text-small text-dark-secondary">
                      Projektledare ser all tid som rapporterats på projektet och kan följa upp budgeten under Rapporter. De kan inte ändra eller godkänna andras tid.
                    </p>
                    {assignmentHint}
                    <div className="border rounded-md p-3 max-h-48 overflow-y-auto space-y-2">
                      {users.length === 0 ? (
                        <p className="text-small text-dark-secondary">Inga användare</p>
                      ) : users.map((u) => (
                        <label key={u.id} className="flex items-center gap-2 text-sm cursor-pointer">
                          <Checkbox
                            checked={managerIds.includes(u.id)}
                            disabled={!canAssign}
                            onCheckedChange={(v) => {
                              setManagerIds(v ? [...managerIds, u.id] : managerIds.filter(id => id !== u.id));
                            }}
                          />
                          <span>{u.full_name || u.email}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  {!isPublic && (
                    <div className="space-y-2">
                      <label className="sk-form-label font-normal">Organisationer som ser projektet</label>
                      <p className="text-small text-dark-secondary">
                        Alla i de valda organisationerna ser projektet och kan rapportera tid på det, utöver medlemmarna nedan.
                      </p>
                      {assignmentHint}
                      <div className="border rounded-md p-3 max-h-48 overflow-y-auto space-y-2">
                        {organizations.length === 0 ? (
                          <p className="text-small text-dark-secondary">Inga organisationer finns upplagda</p>
                        ) : organizations.map((o) => (
                          <label key={o.id} className="flex items-center gap-2 text-sm cursor-pointer">
                            <Checkbox
                              checked={organizationIds.includes(o.id)}
                              disabled={!canAssign}
                              onCheckedChange={(v) => {
                                setOrganizationIds(v ? [...organizationIds, o.id] : organizationIds.filter(id => id !== o.id));
                              }}
                            />
                            <span>{o.name}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                  {!isPublic && (
                    <div className="space-y-2">
                      <label className="sk-form-label font-normal">Medlemmar</label>
                      {assignmentHint}
                      <div className="border rounded-md p-3 max-h-48 overflow-y-auto space-y-2">
                        {users.length === 0 ? (
                          <p className="text-small text-dark-secondary">Inga användare</p>
                        ) : users.map((u) => (
                          <label key={u.id} className="flex items-center gap-2 text-sm cursor-pointer">
                            <Checkbox
                              checked={memberIds.includes(u.id)}
                              disabled={!canAssign}
                              onCheckedChange={(v) => {
                                setMemberIds(v ? [...memberIds, u.id] : memberIds.filter(id => id !== u.id));
                              }}
                            />
                            <span>{u.full_name || u.email}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setDialogOpen(false)}>Avbryt</Button>
                  <Button onClick={save} disabled={saving}>
                    {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Spara
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4 mb-4">
              <div className="space-y-2">
                <label className="sk-form-label font-normal" htmlFor="pf-search">Sök projekt</label>
                <div className="relative">
                  <input className="sk-form-input sk-form-input-md w-full"
                    id="pf-search"
                    type="search"
                    placeholder="Namn, kund, nummer eller skapare"
                    value={filters.search}
                    onChange={(e) => setFilter('q', e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-[var(--sk-spacing-8)]">
                <label className="sk-form-label font-normal" htmlFor="pf-type">Projekttyp</label>
                <select id="pf-type" className="sk-form-select sk-form-select-md font-normal w-full" value={filters.type} onChange={(event) => setFilter('type', event.target.value)}>
                  <option value="all">Alla typer</option>
                  {PROJECT_TYPES.map((t) => <option key={t} value={t}>{PROJECT_TYPE_LABELS[t]}</option>)}
                  <option value="unset">Ej angiven</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="sk-form-label font-normal" htmlFor="pf-status">Status</label>
                <select id="pf-status" className="sk-form-select sk-form-select-md font-normal w-full" value={filters.status} onChange={(event) => setFilter('status', event.target.value)}>
                  <option value="active">Aktiva</option>
                  <option value="all">Alla</option>
                  <option value="ended">Avslutade</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="sk-form-label font-normal" htmlFor="pf-org">Synligt för organisation</label>
                <select id="pf-org" className="sk-form-select sk-form-select-md font-normal w-full" value={filters.organizationId} onChange={(event) => setFilter('org', event.target.value)}>
                  <option value="all">Alla organisationer</option>
                  {organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </div>
            </div>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : projects.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Inga projekt skapade ännu.</p>
            ) : filteredProjects.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-8">
                <p className="text-center text-muted-foreground">Inga projekt matchar sökningen.</p>
                <Button variant="outline" onClick={clearFilters}>Rensa filter</Button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredProjects.map((p) => (
                  <div key={p.id} className="border rounded-lg p-4 flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold">{p.name}</h3>
                        {projectTypeLabel(p.project_type) && <Badge variant="secondary">{projectTypeLabel(p.project_type)}</Badge>}
                        {projectCostLabel(p) && <CostBadge status={p.is_capex ? 'warning' : 'info'}>{projectCostLabel(p)}</CostBadge>}
                        {!p.is_capex && p.economic_project_number && <Badge variant="outline" className="font-mono">#{p.economic_project_number}</Badge>}
                        {p.pob_number && <Badge variant="outline" className="font-mono">POB {p.pob_number}</Badge>}
                         {!isProjectActive(p.active, p.ended_on) && <Badge variant="secondary">Inaktiv</Badge>}
                        {p.is_public && <Badge>Öppet för alla</Badge>}
                        {p.restrict_activities && <Badge variant="outline">Endast egna aktiviteter</Badge>}
                        {!p.require_time_type && <Badge variant="outline">Ingen tidstyp</Badge>}
                        {p.is_default && <Badge>Standardrad</Badge>}
                        {p.customer && <Badge variant="outline">{p.customer.name}</Badge>}
                      </div>
                      {p.description && <p className="text-small text-dark-secondary mt-1">{p.description}</p>}
                      {p.activity_type_id && <p className="text-small text-dark-secondary">Aktivitetstyp: {activityTypes.data?.find((item) => item.id === p.activity_type_id) ? activityTypeLabel(activityTypes.data.find((item) => item.id === p.activity_type_id)!) : 'Kunde inte läsa aktivitetstypen'}</p>}
                      <p className="text-small text-dark-secondary">Skapat: {getProjectToday(new Date(p.created_at))}{p.ended_on ? ` · Avslutsdatum: ${p.ended_on}` : ''}</p>
                      <p className="text-small text-dark-secondary">Skapad av: {p.created_by_name ?? 'Okänd (äldre projekt)'}</p>
                      {p.managers.length > 0 && (
                        <p className="text-small text-dark-secondary">Projektledare: {p.managers.map((m) => userNames.get(m.user_id) ?? 'Okänd användare').join(', ')}</p>
                      )}
                      {p.budget_hours != null && projectHours[p.id] !== undefined && (
                        <div className="mt-2 max-w-md">
                          <ProjectBudgetMeter usedHours={projectHours[p.id]} budgetHours={p.budget_hours} />
                        </div>
                      )}
                      <p className="text-small text-dark-secondary mt-1">
                        {p.is_public
                          ? 'Tillgängligt för alla användare'
                          : `${p.members.length} medlem${p.members.length === 1 ? '' : 'mar'} · ${p.organizations.length} organisation${p.organizations.length === 1 ? '' : 'er'}`}
                      </p>
                    </div>
                    {canManageProjectType(p.project_type, isAdmin) ? (
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Redigera ${p.name}`} onClick={() => openEdit(p)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={`Ta bort ${p.name}`} onClick={() => { setRemovalAction('delete'); setRemovingProject(p); }}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    ) : (
                      <p className="text-small text-dark-secondary">Underhålls av administratörer</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      {removingProject && (
        <ConfirmDialog
          show
          title={removalAction === 'deactivate' ? 'Inaktivera projekt' : 'Ta bort projekt'}
          message={removalAction === 'deactivate'
            ? removingProject.activity_type_id
              ? `Projektet "${removingProject.name}" har tidrapporter och kan därför inte tas bort. Vill du inaktivera det? Tidrapporterna behålls och ny tid kan inte registreras på projektet.`
              : `Projektet "${removingProject.name}" har tidrapporter och kan därför inte tas bort. Aktivitetstyp krävs även vid inaktivering. Välj Avbryt, redigera projektet och ange aktivitetstyp innan du inaktiverar det.`
            : `Vill du ta bort projektet "${removingProject.name}"? Projektets sparade rader och tilldelningar tas också bort. Åtgärden kan inte ångras.`}
          confirmLabel={removalAction === 'deactivate' ? 'Inaktivera projekt' : 'Ta bort projekt'}
          variant="error"
          loading={removing}
          onConfirm={() => { void confirmRemoval(); }}
          onCancel={() => { if (!removing) setRemovingProject(null); }}
        />
      )}
    </ProtectedPage>
  );
}
