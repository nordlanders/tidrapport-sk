import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Plus, Pencil, Trash2, FolderKanban } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { isValidPobNumber } from '@/lib/project-billing';
import { getProjectToday, isProjectActive, resolveProjectActive, resolveProjectEndDate } from '@/lib/project-dates';

interface Customer { id: string; name: string; }
interface User { id: string; full_name: string | null; email: string; }
interface Project {
  id: string; name: string; description: string | null; customer_id: string | null; active: boolean;
  is_public: boolean;
  restrict_activities: boolean;
  require_time_type: boolean;
  is_default: boolean;
  is_capex: boolean;
  economic_project_number: string | null;
  pob_number: string | null;
  created_at: string;
  ended_on: string | null;
  customer: { name: string } | null;
  members: { user_id: string }[];
}

export default function ProjectsPage() {
  const { toast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [saving, setSaving] = useState(false);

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
  const [pobNumber, setPobNumber] = useState('');
  const [memberIds, setMemberIds] = useState<string[]>([]);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const [{ data: pData }, { data: cData }, { data: uData }] = await Promise.all([
      supabase.from('projects')
        .select('id, name, description, customer_id, active, is_public, restrict_activities, require_time_type, is_default, is_capex, economic_project_number, pob_number, created_at, ended_on, customer:customers(name), members:project_members(user_id)')
        .order('name'),
      supabase.from('customers').select('id, name').order('name'),
      supabase.from('profiles').select('id, full_name, email').order('full_name'),
    ]);
    setProjects(pData ?? []);
    setCustomers(cData ?? []);
    setUsers(uData ?? []);
    setLoading(false);
  }

  function openCreate() {
    setEditing(null);
    setEndDate('');
    setName(''); setDescription(''); setCustomerId('none'); setActive(true); setIsPublic(false); setRestrictActivities(false); setRequireTimeType(true); setIsDefault(false); setIsCapex(false); setEconomicNumber(''); setPobNumber(''); setMemberIds([]);
    setDialogOpen(true);
  }

  function openEdit(p: Project) {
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
    setPobNumber(p.pob_number ?? '');
    setMemberIds(p.members.map(m => m.user_id));
    setDialogOpen(true);
  }

  async function save() {
    if (!name.trim()) { toast({ title: 'Namn krävs', variant: 'destructive' }); return; }
    const econ = economicNumber.trim();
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
    setSaving(true);
    try {
      const payload = {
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
        pob_number: pob || null,
      };
      let projectId: string;
      if (editing) {
        const { error } = await supabase.from('projects').update(payload).eq('id', editing.id);
        if (error) throw error;
        projectId = editing.id;
        await supabase.from('project_members').delete().eq('project_id', projectId);
      } else {
        const { data, error } = await supabase.from('projects').insert(payload).select('id').single();
        if (error) throw error;
        projectId = data!.id;
      }
      if (!isPublic && memberIds.length) {
        await supabase.from('project_members').insert(memberIds.map(uid => ({ project_id: projectId, user_id: uid })));
      }
      toast({ title: editing ? 'Projekt uppdaterat' : 'Projekt skapat' });
      setDialogOpen(false);
      load();
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : typeof e === 'object' && e !== null && 'message' in e ? String(e.message) : 'Projektet kunde inte sparas.';
      toast({ title: 'Fel', description: message, variant: 'destructive' });
    } finally { setSaving(false); }
  }

  async function remove(p: Project) {
    if (!confirm(`Ta bort projektet "${p.name}"?`)) return;
    const { error } = await supabase.from('projects').delete().eq('id', p.id);
    if (!error) {
      toast({ title: 'Borttaget' });
      load();
      return;
    }
    // Foreign key violation – projektet har kopplade tidrapporter
    const isFkError =
      error.code === '23503' ||
      /foreign key/i.test(error.message) ||
      /time_entries/i.test(error.message);
    if (isFkError) {
      const inactivate = confirm(
        `Projektet "${p.name}" kan inte tas bort eftersom det finns tidrapporter kopplade till det.\n\nVill du istället inaktivera projektet så att det inte längre går att rapportera tid på?`
      );
      if (inactivate) {
        const { error: updErr } = await supabase
          .from('projects')
          .update({ active: false, ended_on: getProjectToday() })
          .eq('id', p.id);
        if (updErr) {
          toast({ title: 'Fel', description: updErr.message, variant: 'destructive' });
        } else {
          toast({ title: 'Projektet inaktiverat' });
          load();
        }
      }
      return;
    }
    toast({ title: 'Fel', description: error.message, variant: 'destructive' });
  }

  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6 fade-in">
        <div>
          <h1 className="text-3xl font-bold">Projekt</h1>
          <p className="text-muted-foreground mt-1">Hantera projekt och medlemmar</p>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FolderKanban className="h-5 w-5 text-primary" />
                Alla projekt
              </CardTitle>
              <CardDescription>{projects.length} projekt</CardDescription>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={openCreate} className="gap-2">
                  <Plus className="h-4 w-4" /> Nytt projekt
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[525px] max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editing ? 'Redigera projekt' : 'Nytt projekt'}</DialogTitle>
                  <DialogDescription>Fyll i projektets uppgifter.</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="p-name">Namn</Label>
                    <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="p-desc">Beskrivning</Label>
                    <Textarea id="p-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="p-cust">Kund</Label>
                    <Select value={customerId} onValueChange={setCustomerId}>
                      <SelectTrigger id="p-cust"><SelectValue placeholder="Välj kund" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Ingen kund</SelectItem>
                        {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="p-active">Aktivt</Label>
                    <Switch id="p-active" checked={active} onCheckedChange={(value) => {
                      setActive(value);
                      setEndDate(value ? '' : getProjectToday());
                    }} />
                  </div>
                  <div>
                    <Label htmlFor="p-created">Skapandedatum</Label>
                    <Input id="p-created" value={editing ? getProjectToday(new Date(editing.created_at)) : 'Sätts automatiskt när projektet sparas'} readOnly />
                  </div>
                  <div>
                    <Label htmlFor="p-ended">Avslutsdatum</Label>
                    <Input id="p-ended" type="date" value={endDate} onChange={(e) => {
                      setEndDate(e.target.value);
                      setActive(resolveProjectActive(active, e.target.value));
                    }} aria-describedby="p-ended-help" />
                    <p id="p-ended-help">Ett framtida datum planerar avslutet. Projektet är aktivt fram till avslutsdatumet och avslutas då automatiskt. När projektet inaktiveras utan datum sätts dagens datum.</p>
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                    <div className="space-y-0.5">
                      <Label htmlFor="p-public">Öppet för alla användare</Label>
                      <p className="text-xs text-muted-foreground">
                        Alla nuvarande och framtida användare kan rapportera tid på projektet.
                      </p>
                    </div>
                    <Switch id="p-public" checked={isPublic} onCheckedChange={setIsPublic} />
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                    <div className="space-y-0.5">
                      <Label htmlFor="p-restrict">Endast egna aktiviteter</Label>
                      <p className="text-xs text-muted-foreground">
                        När detta är på visas bara aktiviteter som specifikt kopplats till projektet i tidsregistreringen – generiska aktiviteter exkluderas.
                      </p>
                    </div>
                    <Switch id="p-restrict" checked={restrictActivities} onCheckedChange={setRestrictActivities} />
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                    <div className="space-y-0.5">
                      <Label htmlFor="p-require-tt">Kräv val av tidstyp</Label>
                      <p className="text-xs text-muted-foreground">
                        När detta är av visas ingen tidstyp-väljare i tidsregistreringen för projektet – all tid sparas som normaltid.
                      </p>
                    </div>
                    <Switch id="p-require-tt" checked={requireTimeType} onCheckedChange={setRequireTimeType} />
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                    <div className="space-y-0.5">
                      <Label htmlFor="p-default">Visa som standardrad för alla</Label>
                      <p className="text-xs text-muted-foreground">
                        Projektet läggs automatiskt till som en rad i tidsregistreringen för alla användare varje vecka.
                      </p>
                    </div>
                    <Switch id="p-default" checked={isDefault} onCheckedChange={setIsDefault} />
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                    <div className="space-y-0.5">
                      <Label htmlFor="p-capex">CAPEX-projekt</Label>
                      <p className="text-xs text-muted-foreground">
                        Markera om projektet är ett CAPEX-projekt. Det visas tydligt i veckotabellen.
                        Ekonomiskt projektnummer för CAPEX måste börja med 9.
                      </p>
                    </div>
                    <Switch id="p-capex" checked={isCapex} onCheckedChange={setIsCapex} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="p-econ">Ekonomiskt projektnummer</Label>
                    <Input
                      id="p-econ"
                      inputMode="numeric"
                      maxLength={5}
                      placeholder={isCapex ? '9XXXX' : '5 siffror'}
                      value={economicNumber}
                      onChange={(e) => setEconomicNumber(e.target.value.replace(/\D/g, '').slice(0, 5))}
                    />
                    <p className="text-xs text-muted-foreground">
                      Valfritt. Måste vara exakt 5 siffror{isCapex ? ' och börja med 9' : ''}.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="p-pob">POB-nummer</Label>
                    <Input
                      id="p-pob"
                      inputMode="numeric"
                      placeholder="Minst 7 siffror"
                      value={pobNumber}
                      onChange={(e) => setPobNumber(e.target.value.replace(/\D/g, ''))}
                    />
                    <p className="text-xs text-muted-foreground">
                      Valfritt. Ange för projekt som ska debiteras – endast siffror, minst 7 stycken.
                      På ett projekt med POB-nummer går det bara att rapportera tid med debiterbara tidstyper.
                    </p>
                  </div>
                  {!isPublic && (
                    <div className="space-y-2">
                      <Label>Medlemmar</Label>
                      <div className="border rounded-md p-3 max-h-48 overflow-y-auto space-y-2">
                        {users.length === 0 ? (
                          <p className="text-sm text-muted-foreground">Inga användare</p>
                        ) : users.map((u) => (
                          <label key={u.id} className="flex items-center gap-2 text-sm cursor-pointer">
                            <Checkbox
                              checked={memberIds.includes(u.id)}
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
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : projects.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Inga projekt skapade ännu.</p>
            ) : (
              <div className="space-y-3">
                {projects.map((p) => (
                  <div key={p.id} className="border rounded-lg p-4 flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold">{p.name}</h3>
                        {p.is_capex && <Badge className="bg-amber-500 text-amber-950 hover:bg-amber-500/90">CAPEX</Badge>}
                        {p.economic_project_number && <Badge variant="outline" className="font-mono">#{p.economic_project_number}</Badge>}
                        {p.pob_number && <Badge variant="outline" className="font-mono">POB {p.pob_number}</Badge>}
                         {!isProjectActive(p.active, p.ended_on) && <Badge variant="secondary">Inaktiv</Badge>}
                        {p.is_public && <Badge>Öppet för alla</Badge>}
                        {p.restrict_activities && <Badge variant="outline">Endast egna aktiviteter</Badge>}
                        {!p.require_time_type && <Badge variant="outline">Ingen tidstyp</Badge>}
                        {p.is_default && <Badge>Standardrad</Badge>}
                        {p.customer && <Badge variant="outline">{p.customer.name}</Badge>}
                      </div>
                      {p.description && <p className="text-sm text-muted-foreground mt-1">{p.description}</p>}
                      <p>Skapat: {getProjectToday(new Date(p.created_at))}{p.ended_on ? ` · Avslutsdatum: ${p.ended_on}` : ''}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {p.is_public
                          ? 'Tillgängligt för alla användare'
                          : `${p.members.length} medlem${p.members.length === 1 ? '' : 'mar'}`}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" aria-label={`Redigera ${p.name}`} onClick={() => openEdit(p)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => remove(p)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProtectedPage>
  );
}
