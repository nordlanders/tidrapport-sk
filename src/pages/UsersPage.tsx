import { FunctionsHttpError } from '@supabase/supabase-js';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Loader2, Users, UsersRound, Shield, ShieldOff, FileCheck, FileX, KeyRound, Building2, UserPlus, UserCog, Clock, Briefcase, Landmark } from 'lucide-react';
import { approvalOrganizationIds, hasScopedApprovalRole } from '@/lib/approval-scope';
import { organizationChoiceLabel, organizationOptions } from '@/lib/organization-hierarchy';
import { LINE_MANAGER_REMOVED_MESSAGE } from '@/lib/organization-manager';
import { canAssignTeam, lineManagerAssignedMessage, NO_TEAM } from '@/lib/team-membership';
import { fetchTeams, setUserTeam, type Team } from '@/lib/teams-service';
import { EMPLOYMENT_TYPES, employmentTypeLabel, toEmploymentType } from '@/lib/hourly-rates';
import { setUserEmploymentType } from '@/lib/hourly-rates-service';
import { formatLastLogin } from '@/lib/format-last-login';
import { filterUsers, PENDING_ORGANIZATION_LABEL } from '@/lib/user-search';
import { fetchUserActivity } from '@/lib/user-activity-service';
import { useToast } from '@/hooks/use-toast';
import { UserImportPanel } from '@/components/users/user-import-panel';

interface UserRow {
  id: string; email: string; full_name: string | null;
  organization_id: string | null;
  requested_organization_id: string | null;
  team_id: string | null;
  employment_type: string;
  last_sign_in_at: string | null;
  uses_sso: boolean;
  roles: string[];
}

interface Organization { id: string; name: string; parent_id: string | null; }

const NO_ORG = '__none__';

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  // Names and e-mail addresses typed here must not end up in the page address or browser history.
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [approverOrgs, setApproverOrgs] = useState<Record<string, string[]>>({});
  const [activityUnavailable, setActivityUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pwTarget, setPwTarget] = useState<UserRow | null>(null);
  const [pwValue, setPwValue] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [orgTarget, setOrgTarget] = useState<UserRow | null>(null);
  const [orgSelection, setOrgSelection] = useState<Set<string>>(new Set());
  const [orgSaving, setOrgSaving] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [createSaving, setCreateSaving] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newOrgId, setNewOrgId] = useState<string>(NO_ORG);
  const orgOptions = useMemo(() => organizationOptions(
    orgs.map((organization) => ({ id: organization.id, name: organization.name, parentId: organization.parent_id })),
  ), [orgs]);
  const visibleUsers = useMemo(() => filterUsers(users, search, orgs, teams), [users, search, orgs, teams]);

  useEffect(() => { load(); }, []);

  async function handleCreateUser() {
    const email = newEmail.trim();
    const fullName = newName.trim();
    if (!email || !email.includes('@')) {
      toast({ title: 'Giltig e-post krävs', variant: 'destructive' });
      return;
    }
    if (!fullName) {
      toast({ title: 'Namn krävs', variant: 'destructive' });
      return;
    }
    if (newPassword.length < 12) {
      toast({ title: 'För kort lösenord', description: 'Minst 12 tecken.', variant: 'destructive' });
      return;
    }
    setCreateSaving(true);
    const { data, error } = await supabase.functions.invoke('admin-create-user', {
      body: {
        email,
        full_name: fullName,
        password: newPassword,
        organization_id: newOrgId === NO_ORG ? null : newOrgId,
      },
    });
    setCreateSaving(false);
    if (error || (data && (data as { error?: string }).error)) {
      const msg = (data as { error?: string } | null)?.error ?? error?.message ?? 'Okänt fel';
      toast({ title: 'Kunde inte skapa användare', description: msg, variant: 'destructive' });
      return;
    }
    toast({ title: 'Användare skapad', description: `${fullName} kan logga in och måste byta lösenord.` });
    setCreateOpen(false);
    load();
  }


  async function handleSetPassword() {
    if (!pwTarget) return;
    if (pwValue.length < 12) {
      toast({ title: 'För kort lösenord', description: 'Minst 12 tecken.', variant: 'destructive' });
      return;
    }
    setPwSaving(true);
    const { data, error } = await supabase.functions.invoke('admin-set-password', {
      body: { user_id: pwTarget.id, new_password: pwValue },
    });
    setPwSaving(false);
    if (error || (data && (data as { error?: string }).error)) {
      const refusal: unknown = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : data;
      const msg = (refusal as { error?: string } | null)?.error ?? error?.message ?? 'Okänt fel';
      toast({ title: 'Kunde inte sätta lösenord', description: msg, variant: 'destructive' });
      return;
    }
    toast({
      title: 'Lösenord uppdaterat',
      description: `${pwTarget.full_name || pwTarget.email} måste byta lösenord vid nästa inloggning.`,
    });
    setPwTarget(null);
    setPwValue('');
  }

  async function load() {
    setLoading(true);
    const [{ data: profiles }, { data: roles }, { data: orgRows }, { data: ao }, activity, teamRows] = await Promise.all([
      supabase.from('profiles').select('id, email, full_name, organization_id, requested_organization_id, team_id, employment_type').order('full_name'),
      supabase.from('user_roles').select('user_id, role'),
      supabase.from('organizations').select('id, name, parent_id').order('name'),
      supabase.from('approver_organizations').select('approver_id, organization_id'),
      fetchUserActivity().catch(() => null),
      fetchTeams(),
    ]);
    const rolesByUser = (roles ?? []).reduce<Record<string, string[]>>((acc, r) => {
      (acc[r.user_id] ||= []).push(r.role);
      return acc;
    }, {});
    setActivityUnavailable(activity === null);
    setUsers((profiles ?? []).map((p) => ({
      ...p,
      last_sign_in_at: activity?.[p.id]?.lastSignInAt ?? null,
      uses_sso: activity?.[p.id]?.usesSso ?? false,
      roles: rolesByUser[p.id] ?? [],
    })));
    setOrgs((orgRows ?? []) as Organization[]);
    setTeams(teamRows);
    const aoMap: Record<string, string[]> = {};
    (ao ?? []).forEach((row) => {
      (aoMap[row.approver_id] ||= []).push(row.organization_id);
    });
    setApproverOrgs(aoMap);
    setLoading(false);
  }

  async function setUserOrganization(u: UserRow, value: string) {
    const newOrg = value === NO_ORG ? null : value;
    const { error } = await supabase.from('profiles').update({ organization_id: newOrg }).eq('id', u.id);
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Organisation uppdaterad' });
    load();
  }

  async function handleSetUserTeam(u: UserRow, value: string) {
    try {
      await setUserTeam(u.id, value === NO_TEAM ? null : value);
      toast({ title: 'Teamtillhörighet uppdaterad' });
      load();
    } catch (error) {
      toast({ title: 'Kunde inte uppdatera team', description: error instanceof Error ? error.message : 'Försök igen.', variant: 'destructive' });
    }
  }

  async function handleSetEmploymentType(u: UserRow, value: string) {
    try {
      const employmentType = toEmploymentType(value);
      await setUserEmploymentType(u.id, employmentType);
      toast({ title: `${u.full_name || u.email} är nu ${employmentTypeLabel(employmentType).toLocaleLowerCase('sv-SE')}` });
      load();
    } catch (error) {
      toast({ title: 'Kunde inte uppdatera kategori', description: error instanceof Error ? error.message : 'Försök igen.', variant: 'destructive' });
    }
  }

  function openApproverOrgs(u: UserRow) {
    setOrgTarget(u);
    setOrgSelection(new Set(approverOrgs[u.id] ?? []));
  }

  async function saveApproverOrgs() {
    if (!orgTarget) return;
    setOrgSaving(true);
    const current = new Set(approverOrgs[orgTarget.id] ?? []);
    const toAdd = [...orgSelection].filter((id) => !current.has(id));
    const toRemove = [...current].filter((id) => !orgSelection.has(id));
    if (toRemove.length) {
      const { error } = await supabase
        .from('approver_organizations')
        .delete()
        .eq('approver_id', orgTarget.id)
        .in('organization_id', toRemove);
      if (error) {
        toast({ title: 'Fel', description: error.message, variant: 'destructive' });
        setOrgSaving(false);
        return;
      }
    }
    if (toAdd.length) {
      const { error } = await supabase
        .from('approver_organizations')
        .insert(toAdd.map((organization_id) => ({ approver_id: orgTarget.id, organization_id })));
      if (error) {
        toast({ title: 'Fel', description: error.message, variant: 'destructive' });
        setOrgSaving(false);
        return;
      }
    }
    setOrgSaving(false);
    setOrgTarget(null);
    toast({ title: 'Organisationer att godkänna för uppdaterade' });
    load();
  }

  async function toggleAdmin(u: UserRow) {
    const isAdmin = u.roles.includes('admin');
    if (isAdmin) {
      if (u.id === currentUser?.id) {
        if (!confirm('Du tar bort din egen admin-behörighet. Fortsätt?')) return;
      }
      const { error } = await supabase.from('user_roles').delete().eq('user_id', u.id).eq('role', 'admin');
      if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      else { toast({ title: 'Admin borttagen' }); load(); }
    } else {
      const { error } = await supabase.from('user_roles').insert({ user_id: u.id, role: 'admin' });
      if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      else { toast({ title: 'Admin tilldelad' }); load(); }
    }
  }

  async function toggleApprover(u: UserRow) {
    const isApprover = u.roles.includes('approver');
    if (isApprover) {
      const { error } = await supabase.from('user_roles').delete().eq('user_id', u.id).eq('role', 'approver');
      if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      else { toast({ title: 'Godkännanderätt borttagen' }); load(); }
    } else {
      const { error } = await supabase.from('user_roles').insert({ user_id: u.id, role: 'approver' });
      if (error) toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      else { toast({ title: 'Godkännanderätt tilldelad' }); load(); }
    }
  }

  async function toggleLineManager(u: UserRow) {
    const isLineManager = u.roles.includes('line_manager');
    const { error } = isLineManager
      ? await supabase.from('user_roles').delete().eq('user_id', u.id).eq('role', 'line_manager')
      : await supabase.from('user_roles').insert({ user_id: u.id, role: 'line_manager' });
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: isLineManager ? LINE_MANAGER_REMOVED_MESSAGE : lineManagerAssignedMessage(u.team_id !== null) });
    load();
  }

  async function toggleEconomy(u: UserRow) {
    const isEconomy = u.roles.includes('economy');
    const { error } = isEconomy
      ? await supabase.from('user_roles').delete().eq('user_id', u.id).eq('role', 'economy')
      : await supabase.from('user_roles').insert({ user_id: u.id, role: 'economy' });
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: isEconomy ? 'Rollen ekonomi borttagen' : 'Rollen ekonomi tilldelad' });
    load();
  }

  async function togglePortfolioManager(u: UserRow) {
    const isPortfolioManager = u.roles.includes('portfolio_manager');
    const { error } = isPortfolioManager
      ? await supabase.from('user_roles').delete().eq('user_id', u.id).eq('role', 'portfolio_manager')
      : await supabase.from('user_roles').insert({ user_id: u.id, role: 'portfolio_manager' });
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: isPortfolioManager ? 'Rollen projektportföljansvarig borttagen' : 'Rollen projektportföljansvarig tilldelad' });
    load();
  }

  const orgTargetIsLineManager = !!orgTarget?.roles.includes('line_manager');

  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6 fade-in">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-3xl font-bold">Användare</h1>
            <p className="text-muted-foreground mt-1">Hantera teammedlemmar, roller och organisationer</p>
          </div>
          <div className="flex flex-wrap gap-[var(--sk-spacing-12)]">
            <button type="button" className="sk-btn sk-btn-md sk-btn-secondary" disabled={importOpen} onClick={() => setImportOpen(true)}>Importera användare</button>
            <Button onClick={() => { setCreateOpen(true); setNewEmail(''); setNewName(''); setNewPassword(''); setNewOrgId(NO_ORG); }} className="gap-2">
              <UserPlus className="h-4 w-4" /> Skapa användare
            </Button>
          </div>
        </div>

        {importOpen && <UserImportPanel onClose={() => setImportOpen(false)} onImported={() => void load()} />}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" /> Alla användare
            </CardTitle>
            <CardDescription>
              {visibleUsers.length} av {users.length} användare visas. Nya användare skapas av admin.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-[var(--sk-spacing-16)]">
            <div className="flex flex-col gap-[var(--sk-spacing-8)]">
              <Label htmlFor="user-search">Sök användare, team, organisation, roll eller kategori</Label>
              <Input
                id="user-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Till exempel Drift eller linjechef"
                autoComplete="off"
              />
            </div>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : users.length === 0 ? (
              <p className="py-[var(--sk-spacing-24)] text-center text-small text-dark-secondary">Inga användare finns.</p>
            ) : visibleUsers.length === 0 ? (
              <p role="status" className="py-[var(--sk-spacing-24)] text-center text-small text-dark-secondary">Inga användare matchar sökningen.</p>
            ) : (
              <div className="space-y-3">
                {visibleUsers.map((u) => {
                  const isAdmin = u.roles.includes('admin');
                  const isApprover = u.roles.includes('approver');
                  const orgName = orgs.find((o) => o.id === u.organization_id)?.name;
                  const requestedOrgName = u.organization_id || !u.requested_organization_id
                    ? null
                    : orgs.find((o) => o.id === u.requested_organization_id)?.name ?? 'Borttagen organisation';
                  const isLineManager = u.roles.includes('line_manager');
                  const isPortfolioManager = u.roles.includes('portfolio_manager');
                  const isEconomy = u.roles.includes('economy');
                  const approverOrgCount = approvalOrganizationIds({
                    roles: u.roles,
                    organizationId: u.organization_id,
                    assignedOrganizationIds: approverOrgs[u.id] ?? [],
                    organizations: orgs.map((o) => ({ id: o.id, name: o.name, parentId: o.parent_id })),
                  }).length;
                  return (
                    <div key={u.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold">{u.full_name || u.email}</h3>
                            {isAdmin && <Badge className="bg-accent text-accent-foreground">Admin</Badge>}
                            {isApprover && <Badge className="bg-primary/15 text-primary">Godkännare</Badge>}
                            {isLineManager && <Badge className="bg-primary/15 text-primary">Linjechef</Badge>}
                            {isPortfolioManager && <Badge className="bg-primary/15 text-primary">Projektportföljansvarig</Badge>}
                            {isEconomy && <Badge className="bg-primary/15 text-primary">Ekonomi</Badge>}
                            {!isAdmin && !isApprover && !isLineManager && !isPortfolioManager && !isEconomy && <Badge variant="secondary">Medarbetare</Badge>}
                            {u.employment_type === 'consultant' && <Badge variant="outline">Konsult</Badge>}
                            {u.id === currentUser?.id && <Badge variant="outline">Du</Badge>}
                            {orgName && (
                              <Badge variant="outline" className="gap-1">
                                <Building2 className="h-3 w-3" /> {orgName}
                              </Badge>
                            )}
                            {u.team_id && (
                              <Badge variant="outline" className="gap-1">
                                <UsersRound className="h-3 w-3" /> {teams.find((team) => team.id === u.team_id)?.name ?? 'Borttaget team'}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">{u.email}</p>
                          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            Senast inloggad: {activityUnavailable ? 'Ej tillgänglig' : formatLastLogin(u.last_sign_in_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {u.uses_sso ? (
                            <span className="text-xs text-muted-foreground">Loggar in med SSO – lösenord kan inte sättas här</span>
                          ) : (
                            <Button variant="outline" size="sm" onClick={() => { setPwTarget(u); setPwValue(''); }} className="gap-2">
                              <KeyRound className="h-4 w-4" /> Sätt lösenord
                            </Button>
                          )}
                          <Button variant="outline" size="sm" onClick={() => toggleApprover(u)} className="gap-2">
                            {isApprover ? (<><FileX className="h-4 w-4" /> Ta bort godkännare</>) : (<><FileCheck className="h-4 w-4" /> Gör till godkännare</>)}
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => toggleLineManager(u)} className="gap-2">
                            <UserCog className="h-4 w-4" /> {isLineManager ? 'Ta bort linjechef' : 'Gör till linjechef'}
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => toggleEconomy(u)} className="gap-2">
                            <Landmark className="h-4 w-4" /> {isEconomy ? 'Ta bort ekonomi' : 'Gör till ekonomi'}
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => togglePortfolioManager(u)} className="gap-2">
                            <Briefcase className="h-4 w-4" /> {isPortfolioManager ? 'Ta bort projektportföljansvarig' : 'Gör till projektportföljansvarig'}
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => toggleAdmin(u)} className="gap-2">
                            {isAdmin ? (<><ShieldOff className="h-4 w-4" /> Ta bort admin</>) : (<><Shield className="h-4 w-4" /> Gör till admin</>)}
                          </Button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-start gap-4 pt-2 border-t">
                        <div className="space-y-1 min-w-[240px]">
                          <Label className="text-xs" htmlFor={`user-organization-${u.id}`}>Tillhör organisation</Label>
                          <Select
                            value={u.organization_id ?? NO_ORG}
                            onValueChange={(value) => setUserOrganization(u, value)}
                          >
                            <SelectTrigger id={`user-organization-${u.id}`}>
                              <SelectValue placeholder="Välj organisation">
                                {orgOptions.find((option) => option.id === u.organization_id)?.name ?? '– Ingen organisation –'}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value={NO_ORG}>– Ingen organisation –</SelectItem>
                              {orgOptions.map((option) => (
                                <SelectItem key={option.id} value={option.id}>{organizationChoiceLabel(option)}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {requestedOrgName && u.requested_organization_id && (
                            <div className="flex flex-wrap items-center gap-[var(--sk-spacing-8)]">
                              <p className="text-small text-dark-secondary">{PENDING_ORGANIZATION_LABEL}: {requestedOrgName}</p>
                              <Button size="sm" onClick={() => setUserOrganization(u, u.requested_organization_id ?? NO_ORG)}>
                                Bekräfta organisation
                              </Button>
                            </div>
                          )}
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs" htmlFor={`user-team-${u.id}`}>Tillhör team</Label>
                          <Select
                            value={canAssignTeam(u.roles) ? (u.team_id ?? NO_TEAM) : NO_TEAM}
                            onValueChange={(value) => handleSetUserTeam(u, value)}
                            disabled={!canAssignTeam(u.roles)}
                          >
                            <SelectTrigger id={`user-team-${u.id}`}><SelectValue placeholder="Välj team" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value={NO_TEAM}>– Inget team –</SelectItem>
                              {teams.map((team) => (
                                <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {!canAssignTeam(u.roles) && (
                            <p className="text-xs text-muted-foreground">Linjechefer tillhör aldrig ett team.</p>
                          )}
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs" htmlFor={`user-employment-${u.id}`}>Kategori</Label>
                          <Select value={toEmploymentType(u.employment_type)} onValueChange={(value) => handleSetEmploymentType(u, value)}>
                            <SelectTrigger id={`user-employment-${u.id}`}><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {EMPLOYMENT_TYPES.map((type) => (
                                <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        {hasScopedApprovalRole(u.roles) && (
                          <div className="space-y-1">
                            <Label className="text-xs">Godkänner för organisationer</Label>
                            <div>
                              <Button variant="outline" size="sm" onClick={() => openApproverOrgs(u)} className="gap-2">
                                <Building2 className="h-4 w-4" />
                                {approverOrgCount > 0 ? `${approverOrgCount} valda` : 'Välj organisationer'}
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog open={!!pwTarget} onOpenChange={(open) => { if (!open) { setPwTarget(null); setPwValue(''); } }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Sätt nytt lösenord</DialogTitle>
              <DialogDescription>
                {pwTarget?.full_name || pwTarget?.email} kommer tvingas byta lösenord vid nästa inloggning.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="admin-new-password">Nytt lösenord</Label>
              <Input
                id="admin-new-password"
                type="text"
                value={pwValue}
                onChange={(e) => setPwValue(e.target.value)}
                placeholder="Minst 12 tecken"
                autoComplete="off"
              />
              <p className="text-xs text-muted-foreground">
                Skicka det nya lösenordet säkert till användaren. De byter sedan själv vid första inloggningen.
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setPwTarget(null); setPwValue(''); }} disabled={pwSaving}>Avbryt</Button>
              <Button onClick={handleSetPassword} disabled={pwSaving}>
                {pwSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Spara lösenord
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!orgTarget} onOpenChange={(open) => { if (!open) setOrgTarget(null); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Organisationer att godkänna för</DialogTitle>
              <DialogDescription>
                Välj vilka organisationer {orgTarget?.full_name || orgTarget?.email} ska kunna godkänna tidrapporter för.
                {orgTargetIsLineManager && ' Som linjechef ingår den egna organisationen alltid, liksom alla organisationer som ligger under de valda.'}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {orgOptions.length === 0 && (
                <p className="text-sm text-muted-foreground">Inga organisationer finns. Skapa under Organisationer.</p>
              )}
              {orgOptions.map((option) => {
                const isOwnOrg = orgTargetIsLineManager && option.id === orgTarget?.organization_id;
                const checked = isOwnOrg || orgSelection.has(option.id);
                return (
                  <label key={option.id} className="flex items-center gap-3 border rounded-md p-2 cursor-pointer hover:bg-muted/50">
                    <Checkbox
                      checked={checked}
                      disabled={isOwnOrg}
                      onCheckedChange={(v) => {
                        setOrgSelection((prev) => {
                          const next = new Set(prev);
                          if (v) next.add(option.id); else next.delete(option.id);
                          return next;
                        });
                      }}
                    />
                    <span>{organizationChoiceLabel(option)}</span>
                    {isOwnOrg && <span className="text-xs text-muted-foreground">Egen organisation</span>}
                  </label>
                );
              })}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOrgTarget(null)} disabled={orgSaving}>Avbryt</Button>
              <Button onClick={saveApproverOrgs} disabled={orgSaving}>
                {orgSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Spara
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={createOpen} onOpenChange={(open) => { if (!open) setCreateOpen(false); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Skapa ny användare</DialogTitle>
              <DialogDescription>
                Användaren får ett temporärt lösenord och tvingas byta det vid första inloggningen.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="new-user-name">Namn</Label>
                <Input id="new-user-name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="För- och efternamn" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-user-email">E-post</Label>
                <Input id="new-user-email" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="namn@exempel.se" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-user-password">Temporärt lösenord</Label>
                <Input id="new-user-password" type="text" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Minst 12 tecken" autoComplete="off" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-user-organization">Organisation</Label>
                <Select value={newOrgId} onValueChange={setNewOrgId}>
                  <SelectTrigger id="new-user-organization">
                    <SelectValue placeholder="Välj organisation">
                      {orgOptions.find((option) => option.id === newOrgId)?.name ?? '– Ingen organisation –'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_ORG}>– Ingen organisation –</SelectItem>
                    {orgOptions.map((option) => (
                      <SelectItem key={option.id} value={option.id}>{organizationChoiceLabel(option)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={createSaving}>Avbryt</Button>
              <Button onClick={handleCreateUser} disabled={createSaving}>
                {createSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Skapa
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedPage>
  );
}
