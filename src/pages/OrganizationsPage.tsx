import { useEffect, useMemo, useState } from 'react';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Loader2, Building, Pencil, Trash2, Plus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  buildOrganizationTree,
  organizationChoiceLabel,
  selectableParentOptions,
  type OrganizationTreeNode,
} from '@/lib/organization-hierarchy';
import { deleteOrganization, fetchOrganizationManagers, fetchOrganizations, saveOrganization, type OrganizationRecord } from '@/lib/organizations-service';
import { NO_MANAGER, organizationManagerLabel, type OrganizationManager } from '@/lib/organization-manager';

type Organization = OrganizationRecord;
const NO_PARENT = 'none';
const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : 'Något gick fel. Försök igen.');

export const OrganizationsPage = () => {
  const { toast } = useToast();
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [managers, setManagers] = useState<OrganizationManager[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState(NO_PARENT);
  const [managerId, setManagerId] = useState(NO_MANAGER);
  const [saving, setSaving] = useState(false);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [organizations, organizationManagers] = await Promise.all([fetchOrganizations(), fetchOrganizationManagers()]);
      setOrgs(organizations);
      setManagers(organizationManagers);
    } catch (error) {
      toast({ title: 'Fel', description: errorMessage(error), variant: 'destructive' });
    }
    setLoading(false);
  };

  const tree = useMemo(() => buildOrganizationTree(orgs), [orgs]);
  const parentOptions = useMemo(() => selectableParentOptions(orgs, editing?.id ?? null), [orgs, editing]);
  const managersById = useMemo(() => new Map(managers.map((manager) => [manager.id, manager])), [managers]);

  const openNew = (parent?: Organization) => {
    setEditing(null);
    setName('');
    setParentId(parent?.id ?? NO_PARENT);
    setManagerId(NO_MANAGER);
    setDialogOpen(true);
  };

  const openEdit = (org: Organization) => {
    setEditing(org);
    setName(org.name);
    setParentId(org.parentId ?? NO_PARENT);
    setManagerId(org.managerId ?? NO_MANAGER);
    setDialogOpen(true);
  };

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast({ title: 'Namn krävs', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await saveOrganization({
        id: editing?.id ?? null,
        name: trimmed,
        parentId: parentId === NO_PARENT ? null : parentId,
        managerId: managerId === NO_MANAGER ? null : managerId,
      });
    } catch (error) {
      setSaving(false);
      toast({ title: 'Fel', description: errorMessage(error), variant: 'destructive' });
      return;
    }
    setSaving(false);
    toast({ title: editing ? 'Organisation uppdaterad' : 'Organisation skapad' });
    setDialogOpen(false);
    load();
  };

  const remove = async (org: Organization) => {
    if (!confirm(`Ta bort organisationen "${org.name}"? Användare och godkännare kopplade till denna mister kopplingen, och underliggande organisationer flyttas till högsta nivån. Kopplade team måste flyttas eller tas bort först.`)) return;
    try {
      await deleteOrganization(org.id);
    } catch (error) {
      toast({ title: 'Fel', description: errorMessage(error), variant: 'destructive' });
      return;
    }
    toast({ title: 'Organisation borttagen' });
    load();
  };

  const managerName = (id: string | null): string => {
    if (!id) return 'Ingen chef vald';
    const manager = managersById.get(id);
    return manager ? organizationManagerLabel(manager) : 'Okänd chef';
  };

  const renderNodes = (nodes: OrganizationTreeNode<Organization>[]) => (
    <ul className="flex flex-col gap-[var(--sk-spacing-8)]">
      {nodes.map((org) => (
        <li key={org.id} className="flex flex-col gap-[var(--sk-spacing-8)]">
          <div className="flex flex-wrap items-center justify-between gap-[var(--sk-spacing-12)] rounded-utility border border-divider p-[var(--sk-spacing-12)]">
            <div className="flex flex-col gap-[var(--sk-spacing-4)]">
              <div>{org.name}</div>
              <div className="text-small text-dark-secondary">
                Ansvarig chef: {managerName(org.managerId)}
              </div>
            </div>
            <div className="flex flex-wrap gap-[var(--sk-spacing-8)]">
              <Button variant="outline" size="sm" onClick={() => openNew(org)} aria-label={`Lägg till underorganisation till ${org.name}`}>
                <Plus /> Underorganisation
              </Button>
              <Button variant="outline" size="sm" onClick={() => openEdit(org)} aria-label={`Ändra ${org.name}`}>
                <Pencil /> Ändra
              </Button>
              <Button variant="destructive" size="sm" onClick={() => remove(org)} aria-label={`Ta bort ${org.name}`}>
                <Trash2 /> Ta bort
              </Button>
            </div>
          </div>
          {org.children.length > 0 && (
            <div className="pl-[var(--sk-spacing-24)]">{renderNodes(org.children)}</div>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <ProtectedPage requireAdmin>
      <div className="flex flex-col gap-[var(--sk-spacing-24)]">
        <div className="flex flex-wrap items-start justify-between gap-[var(--sk-spacing-12)]">
          <div>
            <h1 className="text-h3-md">Organisationer</h1>
            <p className="mt-[var(--sk-spacing-4)] text-dark-secondary">
              Hantera vilka organisationer som finns och hur de hänger ihop. En chef når alltid sin egen organisation och alla organisationer som ligger under den.
            </p>
          </div>
          <Button onClick={() => openNew()}>
            <Plus /> Ny organisation
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-[var(--sk-spacing-8)]">
              <Building /> Alla organisationer
            </CardTitle>
            <CardDescription>{orgs.length} organisationer</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-[var(--sk-spacing-32)]">
                <Loader2 className="animate-spin text-dark-secondary" />
              </div>
            ) : orgs.length === 0 ? (
              <p className="py-[var(--sk-spacing-24)] text-center text-small text-dark-secondary">Inga organisationer ännu.</p>
            ) : (
              renderNodes(tree)
            )}
          </CardContent>
        </Card>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editing ? 'Ändra organisation' : 'Ny organisation'}</DialogTitle>
              <DialogDescription>Ange ett unikt namn, var organisationen hör hemma och vem som är ansvarig chef.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-[var(--sk-spacing-8)]">
              <Label htmlFor="org-name">Namn</Label>
              <Input
                id="org-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="t.ex. IT-avdelningen"
              />
            </div>
            <div className="flex min-w-0 flex-col gap-[var(--sk-spacing-8)]">
              <Label htmlFor="org-parent">Överordnad organisation</Label>
              <Select value={parentId} onValueChange={setParentId}>
                <SelectTrigger id="org-parent">
                  <SelectValue>{parentOptions.find((option) => option.id === parentId)?.name ?? 'Ingen (högsta nivån)'}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_PARENT}>Ingen (högsta nivån)</SelectItem>
                  {parentOptions.map((option) => (
                    <SelectItem key={option.id} value={option.id}>{organizationChoiceLabel(option)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-small text-dark-secondary">Chefen för den överordnade organisationen når även den här organisationen.</p>
            </div>
            <div className="flex min-w-0 flex-col gap-[var(--sk-spacing-8)]">
              <Label htmlFor="org-manager">Ansvarig chef</Label>
              <Select value={managerId} onValueChange={setManagerId}>
                <SelectTrigger id="org-manager">
                  <SelectValue>{managerId === NO_MANAGER ? 'Ingen chef vald' : managerName(managerId)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_MANAGER}>Ingen chef vald</SelectItem>
                  {managers.map((manager) => (
                    <SelectItem key={manager.id} value={manager.id}>{organizationManagerLabel(manager)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-small text-dark-secondary">Endast användare med rollen linjechef kan väljas. Valet ändrar inte chefens behörigheter.</p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Avbryt</Button>
              <Button onClick={save} disabled={saving}>
                {saving && <Loader2 className="mr-[var(--sk-spacing-8)] animate-spin" />}
                Spara
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedPage>
  );
};

export default OrganizationsPage;
