import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Loader2, Building, Pencil, Trash2, Plus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface Organization {
  id: string;
  name: string;
}

export const OrganizationsPage = () => {
  const { toast } = useToast();
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('organizations')
      .select('id, name')
      .order('name');
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
    }
    setOrgs((data ?? []) as Organization[]);
    setLoading(false);
  };

  const openNew = () => {
    setEditing(null);
    setName('');
    setDialogOpen(true);
  };

  const openEdit = (org: Organization) => {
    setEditing(org);
    setName(org.name);
    setDialogOpen(true);
  };

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast({ title: 'Namn krävs', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const { error } = editing
      ? await supabase.from('organizations').update({ name: trimmed }).eq('id', editing.id)
      : await supabase.from('organizations').insert({ name: trimmed });
    setSaving(false);
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: editing ? 'Organisation uppdaterad' : 'Organisation skapad' });
    setDialogOpen(false);
    load();
  };

  const remove = async (org: Organization) => {
    if (!confirm(`Ta bort organisationen "${org.name}"? Användare och godkännare kopplade till denna mister kopplingen.`)) return;
    const { error } = await supabase.from('organizations').delete().eq('id', org.id);
    if (error) {
      toast({ title: 'Fel', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Organisation borttagen' });
    load();
  };

  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6 fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Organisationer</h1>
            <p className="text-muted-foreground mt-1">
              Hantera vilka organisationer som finns i systemet. Användare kopplas till en organisation, och godkännare kopplas till en eller flera organisationer.
            </p>
          </div>
          <Button onClick={openNew} className="gap-2">
            <Plus className="h-4 w-4" /> Ny organisation
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building className="h-5 w-5 text-primary" /> Alla organisationer
            </CardTitle>
            <CardDescription>{orgs.length} organisationer</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : orgs.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">Inga organisationer ännu.</p>
            ) : (
              <div className="space-y-2">
                {orgs.map((org) => (
                  <div key={org.id} className="border rounded-lg p-3 flex items-center justify-between gap-3">
                    <span className="font-medium">{org.name}</span>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => openEdit(org)} className="gap-2">
                        <Pencil className="h-4 w-4" /> Ändra
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => remove(org)} className="gap-2 text-destructive hover:text-destructive">
                        <Trash2 className="h-4 w-4" /> Ta bort
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editing ? 'Ändra organisation' : 'Ny organisation'}</DialogTitle>
              <DialogDescription>Ange ett unikt namn för organisationen.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="org-name">Namn</Label>
              <Input
                id="org-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="t.ex. IT-avdelningen"
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Avbryt</Button>
              <Button onClick={save} disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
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
