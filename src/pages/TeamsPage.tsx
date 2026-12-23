import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Pencil, Plus, Trash2, UsersRound } from 'lucide-react';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { organizationChoiceLabel, organizationOptions } from '@/lib/organization-hierarchy';
import { organizationManagerLabel } from '@/lib/organization-manager';
import { fetchOrganizationManagers, fetchOrganizations } from '@/lib/organizations-service';
import { deleteTeam, fetchTeamMemberCounts, fetchTeams, saveTeam, type Team } from '@/lib/teams-service';

const NO_ORGANIZATION = '__none__';
const errorMessage = (error: unknown): string => error instanceof Error ? error.message : 'Något gick fel. Försök igen.';

export function TeamsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Team | null>(null);
  const [name, setName] = useState('');
  const [organizationId, setOrganizationId] = useState(NO_ORGANIZATION);

  const teams = useQuery({ queryKey: ['teams'], queryFn: fetchTeams });
  const memberCounts = useQuery({ queryKey: ['team-member-counts'], queryFn: fetchTeamMemberCounts });
  const organizations = useQuery({ queryKey: ['organizations'], queryFn: fetchOrganizations });
  const managers = useQuery({ queryKey: ['organization-managers'], queryFn: fetchOrganizationManagers });
  const orgOptions = useMemo(() => organizationOptions(organizations.data ?? []), [organizations.data]);
  const managersById = useMemo(() => new Map((managers.data ?? []).map((manager) => [manager.id, manager])), [managers.data]);

  const refreshTeams = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['teams'] }),
      queryClient.invalidateQueries({ queryKey: ['team-member-counts'] }),
    ]);
  };

  const saveMutation = useMutation({
    mutationFn: saveTeam,
    onSuccess: async () => {
      await refreshTeams();
      toast({ title: editing ? 'Team uppdaterat' : 'Team skapat' });
      setDialogOpen(false);
    },
    onError: (error) => toast({ title: 'Kunde inte spara teamet', description: errorMessage(error), variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteTeam,
    onSuccess: async () => {
      await refreshTeams();
      toast({ title: 'Team borttaget' });
    },
    onError: (error) => toast({ title: 'Kunde inte ta bort teamet', description: errorMessage(error), variant: 'destructive' }),
  });

  const openNew = () => {
    setEditing(null);
    setName('');
    setOrganizationId(NO_ORGANIZATION);
    setDialogOpen(true);
  };

  const openEdit = (team: Team) => {
    setEditing(team);
    setName(team.name);
    setOrganizationId(team.organizationId ?? NO_ORGANIZATION);
    setDialogOpen(true);
  };

  const save = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast({ title: 'Namn krävs', description: 'Ange ett namn för teamet.', variant: 'destructive' });
      return;
    }
    if (organizationId === NO_ORGANIZATION) {
      toast({ title: 'Organisation krävs', description: 'Välj vilken organisation teamet tillhör.', variant: 'destructive' });
      return;
    }
    saveMutation.mutate({ id: editing?.id ?? null, name: trimmedName, organizationId });
  };

  const remove = (team: Team) => {
    const count = memberCounts.data?.[team.id] ?? 0;
    const consequence = count > 0 ? ` ${count} användare förlorar sin teamtillhörighet.` : '';
    if (!confirm(`Ta bort teamet "${team.name}"?${consequence}`)) return;
    deleteMutation.mutate(team.id);
  };

  const rows = teams.data ?? [];
  const loading = teams.isPending || memberCounts.isPending || organizations.isPending || managers.isPending;
  const loadError = teams.error ?? memberCounts.error ?? organizations.error ?? managers.error;

  return (
    <ProtectedPage requireAdmin>
      <div className="flex flex-col gap-[var(--sk-spacing-24)]">
        <div className="flex flex-wrap items-start justify-between gap-[var(--sk-spacing-12)]">
          <div>
            <h1 className="text-h3-md">Team</h1>
            <p className="mt-[var(--sk-spacing-4)] text-dark-secondary">Skapa team kopplade till en organisation och se hur många användare som tillhör dem. Linjechefer tillhör aldrig ett team.</p>
          </div>
          <Button onClick={openNew}>
            <Plus /> Nytt team
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-[var(--sk-spacing-8)]">
              <UsersRound /> Alla team
            </CardTitle>
            <CardDescription>{teams.isSuccess ? `${rows.length} team` : 'Team, organisation och antal medlemmar'}</CardDescription>
          </CardHeader>
          <CardContent>
            {loadError ? (
              <div role="alert" className="flex flex-col gap-[var(--sk-spacing-12)]">
                <p>Kunde inte läsa teamen.</p>
                <p className="text-small text-dark-secondary">{errorMessage(loadError)}</p>
                <Button variant="outline" onClick={() => { void teams.refetch(); void memberCounts.refetch(); void organizations.refetch(); void managers.refetch(); }}>Försök igen</Button>
              </div>
            ) : loading ? (
              <div className="flex items-center justify-center py-[var(--sk-spacing-32)]" role="status" aria-label="Laddar team">
                <Loader2 className="animate-spin text-dark-secondary" />
              </div>
            ) : rows.length === 0 ? (
              <p className="py-[var(--sk-spacing-24)] text-center text-small text-dark-secondary">Inga team har skapats ännu.</p>
            ) : (
              <ul className="flex flex-col gap-[var(--sk-spacing-12)]" aria-label="Team">
                {rows.map((team) => {
                  const count = memberCounts.data?.[team.id] ?? 0;
                  const organization = organizations.data?.find((item) => item.id === team.organizationId);
                  const manager = organization?.managerId ? managersById.get(organization.managerId) : undefined;
                  return (
                    <li key={team.id} className="flex flex-wrap items-center justify-between gap-[var(--sk-spacing-12)] rounded-utility border border-divider p-[var(--sk-spacing-16)]">
                      <div className="flex flex-col gap-[var(--sk-spacing-8)]">
                        <div className="flex flex-wrap items-center gap-[var(--sk-spacing-8)]">
                          <span>{team.name}</span>
                          <Badge variant="secondary">{count} {count === 1 ? 'medlem' : 'medlemmar'}</Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-[var(--sk-spacing-8)] text-small text-dark-secondary">
                          <span>Organisation: {organization?.name ?? 'Ingen organisation vald'}</span>
                          {organization && <span>Ansvarig chef: {manager ? organizationManagerLabel(manager) : 'Ingen chef vald'}</span>}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-[var(--sk-spacing-8)]">
                        <Button variant="outline" size="sm" onClick={() => openEdit(team)} aria-label={`Ändra ${team.name}`}>
                          <Pencil /> Ändra
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => remove(team)} disabled={deleteMutation.isPending} aria-label={`Ta bort ${team.name}`}>
                          <Trash2 /> Ta bort
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editing ? 'Ändra team' : 'Nytt team'}</DialogTitle>
              <DialogDescription>Ange ett unikt namn och välj organisation. Teamet kan sedan väljas för användare som inte är linjechefer.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-[var(--sk-spacing-8)]">
              <Label htmlFor="team-name">Namn</Label>
              <Input id="team-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="t.ex. Applikationsförvaltning" autoFocus />
            </div>
            <div className="flex min-w-0 flex-col gap-[var(--sk-spacing-8)]">
              <Label htmlFor="team-organization">Organisation</Label>
              <Select value={organizationId} onValueChange={setOrganizationId}>
                <SelectTrigger id="team-organization">
                  <SelectValue>{orgOptions.find((option) => option.id === organizationId)?.name ?? 'Välj organisation'}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_ORGANIZATION}>Välj organisation</SelectItem>
                  {orgOptions.map((option) => (
                    <SelectItem key={option.id} value={option.id}>{organizationChoiceLabel(option)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saveMutation.isPending}>Avbryt</Button>
              <Button onClick={save} disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="mr-[var(--sk-spacing-8)] animate-spin" />}
                Spara
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedPage>
  );
}

export default TeamsPage;
