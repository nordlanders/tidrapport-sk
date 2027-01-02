import { useState } from 'react';
import { Check } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { ConfirmDialog, DataTable, PageHeader } from '@/design-system/sundsvall-design-system-e0288b';
import { useToast } from '@/hooks/use-toast';
import { activityTypeLabel, deleteActivityType, fetchActivityTypes, saveActivityType, type ActivityType } from '@/lib/activity-types-service';

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Något gick fel. Försök igen.';

export function ActivityTypesPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [editing, setEditing] = useState<ActivityType | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [removing, setRemoving] = useState<ActivityType | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [isHidden, setIsHidden] = useState(false);
  const [includeInPortfolio, setIncludeInPortfolio] = useState(true);
  const [saveError, setSaveError] = useState<string | null>(null);
  const types = useQuery({ queryKey: ['activity-types'], queryFn: fetchActivityTypes });
  const search = searchParams.get('q') ?? '';
  const rows = (types.data ?? []).filter((item) => activityTypeLabel(item).toLocaleLowerCase('sv-SE').includes(search.trim().toLocaleLowerCase('sv-SE')));

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['activity-types'] });
  const saveMutation = useMutation({
    mutationFn: saveActivityType,
    onSuccess: async () => {
      await refresh();
      setShowEditor(false);
      toast({ title: editing ? 'Aktivitetstyp uppdaterad' : 'Aktivitetstyp skapad' });
    },
    onError: (error) => setSaveError(errorMessage(error)),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteActivityType,
    onSuccess: async () => {
      await refresh();
      setRemoving(null);
      toast({ title: 'Aktivitetstyp borttagen' });
    },
    onError: (error) => toast({ title: 'Kunde inte ta bort aktivitetstypen', description: errorMessage(error), variant: 'destructive' }),
  });

  const openEditor = (item: ActivityType | null) => {
    setEditing(item);
    setCode(item?.code ?? '');
    setName(item?.name ?? '');
    setIsHidden(item?.is_hidden ?? false);
    setIncludeInPortfolio(item?.include_in_portfolio ?? true);
    setSaveError(null);
    setShowEditor(true);
  };

  return (
    <ProtectedPage requireAdmin>
      <PageHeader title="Aktivitetstyper" description="Kategorisera projekt med ett fyrsiffrigt nummer och en beskrivning. Välj också om projekt med aktivitetstypen ska ingå i Projektportfölj. Aktivitetstyper är separata från de aktiviteter som används vid tidregistrering."
        actions={<button type="button" data-color="vattjom" className="sk-btn sk-btn-md sk-btn-primary" onClick={() => openEditor(null)}>Ny aktivitetstyp</button>} />
      <div className="flex flex-col gap-[var(--sk-spacing-24)]">
        <div className="flex flex-col gap-[var(--sk-spacing-8)]">
          <label className="sk-form-label" htmlFor="activity-types-search">Sök aktivitetstyp</label>
          <input id="activity-types-search" className="sk-form-input sk-form-input-md w-full" value={search} onChange={(event) => {
            const value = event.target.value;
            setSearchParams((previous) => {
              const next = new URLSearchParams(previous);
              if (value) next.set('q', value); else next.delete('q');
              return next;
            }, { replace: true });
          }} />
        </div>
        {types.error ? <div role="alert" className="flex flex-col gap-[var(--sk-spacing-12)]">
          <p>Kunde inte läsa aktivitetstyperna.</p>
          <button type="button" className="sk-btn sk-btn-md sk-btn-secondary" onClick={() => { void types.refetch(); }}>Försök igen</button>
        </div> : <DataTable caption="Aktivitetstyper" rows={rows} loading={types.isPending}
          emptyTitle={search ? 'Inga aktivitetstyper matchar sökningen' : 'Inga aktivitetstyper ännu'}
          emptyDescription="Skapa en aktivitetstyp för att kunna välja den på projekt."
          columns={[
            { key: 'code', label: 'Nummer' },
            { key: 'name', label: 'Beskrivning' },
            { key: 'is_hidden', label: 'Synlighet', render: (item) => <span>{item.is_hidden ? 'Dold – endast administratörer' : 'Valbar för projektskapare'}</span> },
            { key: 'include_in_portfolio', label: 'Projektportfölj', render: (item) => <span>{item.include_in_portfolio === false ? 'Nej' : 'Ja'}</span> },
            { key: 'id', label: 'Åtgärder', sortable: false, render: (item) => <div className="flex flex-wrap gap-[var(--sk-spacing-8)]">
              <button type="button" className="sk-btn sk-btn-sm sk-btn-secondary" aria-label={`Ändra ${item.code}`} onClick={() => openEditor(item)}>Ändra</button>
              <button type="button" className="sk-btn sk-btn-sm sk-btn-secondary" aria-label={`Ta bort ${item.code}`} disabled={deleteMutation.isPending} onClick={() => setRemoving(item)}>Ta bort</button>
            </div> },
          ]} />}
      </div>
      <ConfirmDialog show={showEditor} title={editing ? 'Ändra aktivitetstyp' : 'Ny aktivitetstyp'} confirmLabel="Spara" loading={saveMutation.isPending}
        onCancel={() => { if (!saveMutation.isPending) setShowEditor(false); }}
        onConfirm={() => saveMutation.mutate({ id: editing?.id ?? null, code, name, is_hidden: isHidden, include_in_portfolio: includeInPortfolio })}
        message={<div className="flex flex-col gap-[var(--sk-spacing-16)]">
          <p>Ange exakt fyra siffror och en beskrivning. Numret måste vara unikt.</p>
          <div className="flex flex-col gap-[var(--sk-spacing-8)]">
            <label className="sk-form-label" htmlFor="activity-type-code">Nummer</label>
            <input id="activity-type-code" className="sk-form-input sk-form-input-md w-full" inputMode="numeric" value={code} onChange={(event) => setCode(event.target.value)} aria-describedby="activity-type-code-help" />
            <p id="activity-type-code-help" className="text-small text-dark-secondary">Fyra siffror, till exempel 1160. Inledande nollor behålls.</p>
          </div>
          <div className="flex flex-col gap-[var(--sk-spacing-8)]">
            <label className="sk-form-label" htmlFor="activity-type-name">Beskrivning</label>
            <input id="activity-type-name" className="sk-form-input sk-form-input-md w-full" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="flex flex-col gap-[var(--sk-spacing-8)]">
            <label className="sk-form-checkbox-label-wrapper sk-form-checkbox-label-right">
              <input type="checkbox" className="sk-form-checkbox sk-form-checkbox-md" checked={isHidden} onChange={(event) => setIsHidden(event.target.checked)} aria-describedby="activity-type-hidden-help" />
              <span aria-hidden="true" className="sk-icon pointer-events-none h-[var(--sk-spacing-24)] w-[var(--sk-spacing-24)]"><Check /></span>
              <span className="sk-form-checkbox-label sk-form-checkbox-label-md">Dold</span>
            </label>
            <p id="activity-type-hidden-help" className="text-small text-dark-secondary">Bara administratörer kan välja denna aktivitetstyp på projekt. Befintliga projekts kategorisering behålls.</p>
          </div>
          <div className="flex flex-col gap-[var(--sk-spacing-8)]">
            <label className="sk-form-checkbox-label-wrapper sk-form-checkbox-label-right">
              <input type="checkbox" className="sk-form-checkbox sk-form-checkbox-md" checked={includeInPortfolio} onChange={(event) => setIncludeInPortfolio(event.target.checked)} aria-describedby="activity-type-portfolio-help" />
              <span aria-hidden="true" className="sk-icon pointer-events-none h-[var(--sk-spacing-24)] w-[var(--sk-spacing-24)]"><Check /></span>
              <span className="sk-form-checkbox-label sk-form-checkbox-label-md">Visa i Projektportfölj</span>
            </label>
            <p id="activity-type-portfolio-help" className="text-small text-dark-secondary">Projekt med denna aktivitetstyp ingår i Projektportfölj. Stäng av för att hålla dem utanför; tidrapportering och projektåtkomst påverkas inte.</p>
          </div>
          {saveError && <p role="alert">{saveError}</p>}
        </div>} />
      <ConfirmDialog show={removing !== null} title="Ta bort aktivitetstyp" variant="error" confirmLabel="Ta bort" loading={deleteMutation.isPending}
        message={`Vill du ta bort ${removing ? activityTypeLabel(removing) : 'aktivitetstypen'}? En aktivitetstyp som används på projekt kan inte tas bort.`}
        onCancel={() => { if (!deleteMutation.isPending) setRemoving(null); }}
        onConfirm={() => { if (removing) deleteMutation.mutate(removing.id); }} />
    </ProtectedPage>
  );
}