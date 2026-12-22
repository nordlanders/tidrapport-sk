import { useState, type ComponentProps, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2 } from 'lucide-react';
import { ConfirmDialog, StatusBadge } from '@/design-system/sundsvall-design-system-e0288b';
import { PersonPicker } from '@/components/deputies/person-picker';
import { useAuth } from '@/hooks/useAuth';
import { DELEGATION_STATUS_LABELS, delegationStatus, validateDelegation, type DelegationStatus } from '@/lib/deputy';
import {
  createDelegation, deleteDelegation, fetchDelegations, setDelegationActive, type NamedDelegation, type Person,
} from '@/lib/deputy-service';
import { getProjectToday } from '@/lib/project-dates';

type StatusBadgeStatus = NonNullable<ComponentProps<typeof StatusBadge>['status']>;

const STATUS_COLORS: Record<DelegationStatus, StatusBadgeStatus> = {
  active: 'success', upcoming: 'info', paused: 'warning', ended: 'neutral',
};

interface DeputyRow {
  id: string; delegatorName: string; delegateName: string; period: string; status: DelegationStatus; isActive: boolean;
}

const errorMessage = (failure: unknown, fallback: string): string =>
  failure instanceof Error && failure.message ? failure.message
    : typeof failure === 'object' && failure !== null && 'message' in failure && typeof failure.message === 'string' ? failure.message
      : fallback;

export function DeputiesPage() {
  const { user, fullName, isAdmin, isApprover, isLineManager, refreshUserMeta } = useAuth();
  const queryClient = useQueryClient();
  const today = getProjectToday();
  const canHaveDeputy = isApprover || isLineManager;
  const self: Person | null = user && canHaveDeputy ? { id: user.id, name: fullName?.trim() || user.email || 'Jag', email: user.email ?? '' } : null;

  const [delegator, setDelegator] = useState<Person | null>(null);
  const [delegate, setDelegate] = useState<Person | null>(null);
  const [startsOn, setStartsOn] = useState(today);
  const [endsOn, setEndsOn] = useState('');
  const [formError, setFormError] = useState('');
  const [message, setMessage] = useState('');
  const [removing, setRemoving] = useState<DeputyRow | null>(null);

  // Managers always add a deputy for themselves; administrators pick the manager.
  const chosenDelegator = isAdmin ? delegator : self;

  const delegations = useQuery({
    queryKey: ['deputies', user?.id],
    queryFn: fetchDelegations,
    enabled: Boolean(user) && (isAdmin || canHaveDeputy),
  });

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ['deputies'] });
    await refreshUserMeta();
  }

  const create = useMutation({
    mutationFn: createDelegation,
    onSuccess: async () => {
      setMessage('Vikarien är tillagd.');
      setDelegate(null); setDelegator(null); setEndsOn(''); setStartsOn(today);
      await refresh();
    },
    onError: (failure) => setFormError(errorMessage(failure, 'Kunde inte lägga till vikarien.')),
  });
  const toggle = useMutation({
    mutationFn: (row: DeputyRow) => setDelegationActive(row.id, !row.isActive),
    onSuccess: async (_data, row) => { setMessage(row.isActive ? 'Vikarieuppdraget är pausat.' : 'Vikarieuppdraget är aktiverat.'); await refresh(); },
    onError: (failure) => setMessage(errorMessage(failure, 'Kunde inte ändra vikarieuppdraget.')),
  });
  const remove = useMutation({
    mutationFn: (row: DeputyRow) => deleteDelegation(row.id),
    onSuccess: async () => { setMessage('Vikarieuppdraget är borttaget.'); await refresh(); },
    onError: (failure) => setMessage(errorMessage(failure, 'Kunde inte ta bort vikarieuppdraget.')),
    onSettled: () => setRemoving(null),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    const input = { delegatorId: chosenDelegator?.id ?? null, delegateId: delegate?.id ?? null, startsOn, endsOn };
    const problem = validateDelegation(input, today);
    setFormError(problem ?? '');
    if (!problem) create.mutate(input);
  }

  const toRow = (delegation: NamedDelegation): DeputyRow => ({
    id: delegation.id,
    delegatorName: delegation.delegatorName,
    delegateName: delegation.delegateName,
    period: `${delegation.startsOn} – ${delegation.endsOn}`,
    status: delegationStatus(delegation, today),
    isActive: delegation.isActive,
  });
  const all = delegations.data ?? [];
  const managed = all.filter((delegation) => isAdmin || delegation.delegatorId === user?.id).map(toRow);
  const mine = all.filter((delegation) => delegation.delegateId === user?.id).map(toRow);

  const statusBadge = (row: DeputyRow) => <StatusBadge status={STATUS_COLORS[row.status]}>{DELEGATION_STATUS_LABELS[row.status]}</StatusBadge>;

  return (
    <ProtectedPage requireDeputyAdmin>
      <div className="space-y-6 fade-in">
        <div>
          <h1 className="text-h1-sm">Vikarier</h1>
          <p className="text-muted-foreground mt-1">
            En vikarie granskar och godkänner tid i chefens ställe under en period. Chefen behåller sin egen rätt, och vikarien kan aldrig godkänna sin egen tid.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Lägg till vikarie</CardTitle>
            <CardDescription>
              {isAdmin ? 'Välj vilken godkännare eller linjechef som ska ersättas, och vem som är vikarie.' : 'Välj vem som ska granska tid åt dig, och under vilken period.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit} noValidate>
              <div className="grid gap-4 md:grid-cols-2">
                {isAdmin && (
                  <PersonPicker id="deputy-delegator" label="Chef som ersätts" managersOnly value={delegator} onChange={setDelegator} excludeId={delegate?.id} disabled={create.isPending} />
                )}
                <PersonPicker id="deputy-delegate" label="Vikarie" value={delegate} onChange={setDelegate} excludeId={chosenDelegator?.id} disabled={create.isPending} />
                <div className="space-y-2">
                  <label className="sk-form-label font-normal" htmlFor="deputy-from">Från och med</label>
                  <input id="deputy-from" type="date" className="sk-form-input sk-form-input-md w-full" value={startsOn} disabled={create.isPending} onChange={(event) => setStartsOn(event.target.value)} />
                </div>
                <div className="space-y-2">
                  <label className="sk-form-label font-normal" htmlFor="deputy-to">Till och med</label>
                  <input id="deputy-to" type="date" className="sk-form-input sk-form-input-md w-full" value={endsOn} min={startsOn || today} disabled={create.isPending} onChange={(event) => setEndsOn(event.target.value)} />
                </div>
              </div>
              {formError && <p className="text-destructive" role="alert">{formError}</p>}
              <Button type="submit" disabled={create.isPending}>{create.isPending ? 'Sparar…' : 'Lägg till vikarie'}</Button>
            </form>
          </CardContent>
        </Card>

        {message && <p role="status">{message}</p>}

        <Card>
          <CardHeader>
            <CardTitle>{isAdmin ? 'Alla vikarieuppdrag' : 'Mina vikarier'}</CardTitle>
            <CardDescription>Ett pausat uppdrag ger ingen rätt att godkänna förrän det aktiveras igen.</CardDescription>
          </CardHeader>
          <CardContent>
            {delegations.error ? (
              <div role="alert" className="flex flex-col items-start gap-3">
                <p>Kunde inte läsa vikarieuppdragen.</p>
                <Button variant="outline" onClick={() => void delegations.refetch()}>Försök igen</Button>
              </div>
            ) : delegations.isPending ? (
              <div className="flex items-center justify-center py-8" role="status" aria-label="Laddar vikarieuppdrag">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : managed.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Inga vikarier ännu. Lägg till en vikarie inför semester eller annan frånvaro.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table aria-label="Vikarieuppdrag">
                  <TableHeader>
                    <TableRow>
                      {isAdmin && <TableHead>Chef</TableHead>}
                      <TableHead>Vikarie</TableHead>
                      <TableHead>Period</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Åtgärder</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {managed.map((row) => (
                      <TableRow key={row.id}>
                        {isAdmin && <TableCell>{row.delegatorName}</TableCell>}
                        <TableCell>{row.delegateName}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">{row.period}</TableCell>
                        <TableCell>{statusBadge(row)}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-2">
                            {row.status !== 'ended' && (
                              <Button variant="outline" size="sm" disabled={toggle.isPending} onClick={() => { setMessage(''); toggle.mutate(row); }}>
                                {row.isActive ? 'Pausa' : 'Aktivera'}<span className="sr-only"> {row.delegateName}, {row.period}</span>
                              </Button>
                            )}
                            <Button variant="outline" size="sm" onClick={() => { setMessage(''); setRemoving(row); }}>
                              Ta bort<span className="sr-only"> {row.delegateName}, {row.period}</span>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {mine.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Jag är vikarie för</CardTitle>
              <CardDescription>Under perioden ser du chefens veckor under Godkännanden.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table aria-label="Uppdrag där jag är vikarie">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Chef</TableHead>
                      <TableHead>Period</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mine.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>{row.delegatorName}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">{row.period}</TableCell>
                        <TableCell>{statusBadge(row)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <ConfirmDialog
        show={removing !== null}
        title="Ta bort vikarieuppdraget?"
        message={removing ? `${removing.delegateName} kan inte längre godkänna tid åt ${removing.delegatorName} (${removing.period}).` : ''}
        confirmLabel="Ta bort"
        variant="error"
        loading={remove.isPending}
        onConfirm={() => { if (removing) remove.mutate(removing); }}
        onCancel={() => setRemoving(null)}
      />
    </ProtectedPage>
  );
}
