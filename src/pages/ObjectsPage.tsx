import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ArrowUpDown, Loader2, Pencil, Plus, Upload } from 'lucide-react';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StatusBadge } from '@/design-system/sundsvall-design-system-e0288b';
import { ObjectImportPanel } from '@/components/objects/object-import-panel';
import { useAuth } from '@/hooks/useAuth';
import {
  OBJECT_SERVICE_TYPES, emptyObjectInput, filterObjects, isObjectSortKey, objectToInput, serviceTypeNeedsCustomer, sortObjects, validateObjectInput,
  type ObjectInput, type ObjectRow, type ObjectSortKey,
} from '@/lib/object-register';
import { fetchObjectRegister, saveObject, setObjectActive } from '@/lib/object-register-service';

const COLUMNS: Array<{ key: ObjectSortKey; label: string }> = [
  { key: 'ciNumber', label: 'CI-nummer' }, { key: 'name', label: 'Systemnamn' }, { key: 'systemOwner', label: 'Systemägare' },
  { key: 'systemAdministrator', label: 'Systemförvaltare' }, { key: 'organizationName', label: 'Organisation' },
  { key: 'objectNumber', label: 'Objektnummer' }, { key: 'serviceType', label: 'Tjänstetyp' }, { key: 'isActive', label: 'Status' },
];
const PAGE_STEP = 100;
const NO_SERVICE_TYPE = 'none';
const errorMessage = (failure: unknown, fallback: string): string => (failure instanceof Error && failure.message ? failure.message : fallback);

export function ObjectsPage() {
  const { user, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get('q') ?? '';
  const sortParam = searchParams.get('sort');
  const sortKey: ObjectSortKey = isObjectSortKey(sortParam) ? sortParam : 'name';
  const sortDirection = searchParams.get('dir') === 'desc' ? 'desc' : 'asc';

  const [editing, setEditing] = useState<ObjectRow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<ObjectInput>(emptyObjectInput());
  const [formError, setFormError] = useState('');
  const [message, setMessage] = useState('');
  const [importing, setImporting] = useState(false);
  const [shown, setShown] = useState(PAGE_STEP);

  const register = useQuery({ queryKey: ['object-register', user?.id], queryFn: fetchObjectRegister, enabled: Boolean(user) && isAdmin });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['object-register'] });

  const save = useMutation({
    mutationFn: () => saveObject(editing?.id ?? null, form),
    onSuccess: async () => { setMessage(editing ? 'Objektet är uppdaterat.' : 'Objektet är skapat.'); setDialogOpen(false); await refresh(); },
    onError: (failure) => setFormError(errorMessage(failure, 'Kunde inte spara objektet.')),
  });
  const toggle = useMutation({
    mutationFn: (row: ObjectRow) => setObjectActive(row.id, !row.isActive),
    onSuccess: async (_data, row) => { setMessage(row.isActive ? `${row.name} är inaktiverat.` : `${row.name} är aktiverat.`); await refresh(); },
    onError: (failure) => setMessage(errorMessage(failure, 'Kunde inte ändra objektets status.')),
  });

  function updateParams(change: (params: URLSearchParams) => void) {
    setShown(PAGE_STEP);
    setSearchParams(previous => { const next = new URLSearchParams(previous); change(next); return next; }, { replace: true });
  }
  function sortBy(key: ObjectSortKey) {
    updateParams(params => { params.set('sort', key); params.set('dir', sortKey === key && sortDirection === 'asc' ? 'desc' : 'asc'); });
  }
  function openDialog(row: ObjectRow | null) {
    setEditing(row); setForm(row ? objectToInput(row) : emptyObjectInput()); setFormError(''); setMessage(''); setDialogOpen(true);
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const problem = validateObjectInput(form, { requireOrganization: true });
    setFormError(problem ?? '');
    if (!problem) save.mutate();
  }
  const field = (key: keyof ObjectInput) => ({
    value: form[key], disabled: save.isPending,
    onChange: (event: { target: { value: string } }) => setForm(current => ({ ...current, [key]: event.target.value })),
  });

  const objects = register.data?.objects ?? [];
  const visible = sortObjects(filterObjects(objects, search), sortKey, sortDirection);
  const needsCustomer = serviceTypeNeedsCustomer(form.serviceType);
  const inputClass = 'sk-form-input sk-form-input-md w-full';
  const labelClass = 'sk-form-label font-normal';

  return (
    <ProtectedPage requireAdmin>
      <div className="space-y-6 fade-in">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-h1-sm">Objekt och CI</h1>
            <p className="text-muted-foreground mt-1">Underhåll registret över objekt och configuration items: skapa, ändra, inaktivera och importera.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="gap-2" onClick={() => { setMessage(''); setImporting(true); }} disabled={importing || !register.data}>
              <Upload className="h-4 w-4" aria-hidden="true" /> Importera objekt
            </Button>
            <Button className="gap-2" onClick={() => openDialog(null)} disabled={!register.data}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Nytt objekt
            </Button>
          </div>
        </div>

        {importing && register.data && (
          <ObjectImportPanel organizations={register.data.organizations} existing={objects} onClose={() => setImporting(false)} onImported={() => void refresh()} />
        )}

        {message && <p role="status">{message}</p>}

        <Card>
          <CardHeader>
            <CardTitle>Objekt och CI-poster</CardTitle>
            <CardDescription>
              {register.data ? (search.trim() ? `Visar ${visible.length} av ${objects.length} poster` : `${objects.length} poster totalt`) : 'Läser registret…'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className={labelClass} htmlFor="object-search">Sök objekt</label>
              <input id="object-search" type="search" className={inputClass} placeholder="CI-nummer, systemnamn, ägare, organisation eller objektnummer" value={search}
                onChange={(event) => updateParams(params => { if (event.target.value) params.set('q', event.target.value); else params.delete('q'); })} />
            </div>

            {register.error ? (
              <div role="alert" className="flex flex-col items-start gap-3">
                <p>{errorMessage(register.error, 'Kunde inte läsa objekten.')}</p>
                <Button variant="outline" onClick={() => void register.refetch()}>Försök igen</Button>
              </div>
            ) : register.isPending ? (
              <div className="flex items-center justify-center py-8" role="status" aria-label="Laddar objekt">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : visible.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                {objects.length === 0 ? 'Inga objekt ännu. Skapa ett nytt objekt eller importera från en fil.' : 'Inga objekt matchar sökningen.'}
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <Table aria-label="Objekt och CI-poster">
                    <TableHeader>
                      <TableRow>
                        {COLUMNS.map(column => {
                          const active = sortKey === column.key;
                          const Icon = !active ? ArrowUpDown : sortDirection === 'asc' ? ArrowUp : ArrowDown;
                          return (
                            <TableHead key={column.key} aria-sort={active ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}>
                              <button type="button" className="inline-flex items-center gap-1 whitespace-nowrap" onClick={() => sortBy(column.key)}>
                                {column.label}<Icon className={active ? 'h-3 w-3' : 'h-3 w-3 text-muted-foreground'} aria-hidden="true" />
                              </button>
                            </TableHead>
                          );
                        })}
                        <TableHead>Åtgärder</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visible.slice(0, shown).map(row => (
                        <TableRow key={row.id}>
                          <TableCell className="whitespace-nowrap">{row.ciNumber ?? '–'}</TableCell>
                          <TableCell>{row.name}</TableCell>
                          <TableCell>{row.systemOwner ?? '–'}</TableCell>
                          <TableCell>{row.systemAdministrator ?? '–'}</TableCell>
                          <TableCell>{row.organizationName || '–'}</TableCell>
                          <TableCell className="tabular-nums">{row.objectNumber ?? '–'}</TableCell>
                          <TableCell>{row.serviceType ? <>{row.serviceType}{row.customerName && <span className="block text-muted-foreground">{row.customerName}</span>}</> : '–'}</TableCell>
                          <TableCell><StatusBadge status={row.isActive ? 'success' : 'neutral'}>{row.isActive ? 'Aktiv' : 'Inaktiv'}</StatusBadge></TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button variant="outline" size="sm" onClick={() => openDialog(row)}>
                                <Pencil className="h-3 w-3" aria-hidden="true" /><span className="sr-only">Redigera {row.name}</span>
                              </Button>
                              <Button variant="outline" size="sm" disabled={toggle.isPending} onClick={() => { setMessage(''); toggle.mutate(row); }}>
                                {row.isActive ? 'Inaktivera' : 'Aktivera'}<span className="sr-only"> {row.name}</span>
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {visible.length > shown && (
                  <div className="flex flex-col items-center gap-2">
                    <p className="text-muted-foreground">Visar {shown} av {visible.length} poster.</p>
                    <Button variant="outline" onClick={() => setShown(current => current + PAGE_STEP)}>Visa fler</Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!save.isPending) setDialogOpen(open); }}>
        <DialogContent className="max-h-[100vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Redigera objekt' : 'Nytt objekt'}</DialogTitle>
            <DialogDescription>Minst ett av CI-nummer och objektnummer måste anges.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={submit} noValidate>
            <div className="space-y-2">
              <label className={labelClass} htmlFor="object-ci">CI-nummer</label>
              <input id="object-ci" className={inputClass} {...field('ciNumber')} />
            </div>
            <div className="space-y-2">
              <label className={labelClass} htmlFor="object-name">Systemnamn (obligatoriskt)</label>
              <input id="object-name" className={inputClass} required {...field('name')} />
            </div>
            <div className="space-y-2">
              <label className={labelClass} htmlFor="object-owner">Systemägare</label>
              <input id="object-owner" className={inputClass} {...field('systemOwner')} />
            </div>
            <div className="space-y-2">
              <label className={labelClass} htmlFor="object-administrator">Systemförvaltare</label>
              <input id="object-administrator" className={inputClass} {...field('systemAdministrator')} />
            </div>
            <div className="space-y-2">
              <label className={labelClass} htmlFor="object-service-type">Tjänstetyp</label>
              <Select value={form.serviceType || NO_SERVICE_TYPE} disabled={save.isPending}
                onValueChange={(value) => setForm(current => ({ ...current, serviceType: value === NO_SERVICE_TYPE ? '' : value }))}>
                <SelectTrigger id="object-service-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_SERVICE_TYPE}>Ingen tjänstetyp</SelectItem>
                  {OBJECT_SERVICE_TYPES.map(type => <SelectItem key={type} value={type}>{type}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className={labelClass} htmlFor="object-organization">Ägande organisation (obligatoriskt)</label>
              <Select value={form.organizationId} disabled={save.isPending} onValueChange={(value) => setForm(current => ({ ...current, organizationId: value }))}>
                <SelectTrigger id="object-organization"><SelectValue placeholder="Välj ägande organisation" /></SelectTrigger>
                <SelectContent>
                  {(register.data?.organizations ?? []).map(org => <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {needsCustomer && (
              <div className="space-y-2">
                <label className={labelClass} htmlFor="object-customer">Kund (obligatoriskt)</label>
                <Select value={form.customerId} disabled={save.isPending} onValueChange={(value) => setForm(current => ({ ...current, customerId: value }))}>
                  <SelectTrigger id="object-customer"><SelectValue placeholder="Välj kund" /></SelectTrigger>
                  <SelectContent>
                    {(register.data?.customers ?? []).map(customer => <SelectItem key={customer.id} value={customer.id}>{customer.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <label className={labelClass} htmlFor="object-number">Objektnummer</label>
              <input id="object-number" className={inputClass} inputMode="numeric" maxLength={7} aria-describedby="object-number-help" {...field('objectNumber')} />
              <p id="object-number-help" className="text-small text-dark-secondary">Exakt sju siffror.</p>
            </div>
            {formError && <p className="text-destructive" role="alert">{formError}</p>}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" disabled={save.isPending} onClick={() => setDialogOpen(false)}>Avbryt</Button>
              <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Sparar…' : editing ? 'Spara' : 'Skapa objekt'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </ProtectedPage>
  );
}
