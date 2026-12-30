import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { ConfirmDialog, DataTable, PageHeader } from '@/design-system/sundsvall-design-system-e0288b';
import { activityTypeLabel, fetchActivityTypes } from '@/lib/activity-types-service';
import { fetchServiceTypeMappings, saveServiceTypeMapping, type ServiceTypeMapping } from '@/lib/service-type-mappings-service';

export function ServiceTypeMappingsPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<ServiceTypeMapping | null>(null);
  const [selected, setSelected] = useState('none');
  const [message, setMessage] = useState('');
  const mappings = useQuery({ queryKey: ['service-type-mappings'], queryFn: fetchServiceTypeMappings });
  const types = useQuery({ queryKey: ['activity-types'], queryFn: fetchActivityTypes });
  const save = useMutation({
    mutationFn: saveServiceTypeMapping,
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['service-type-mappings'] }), queryClient.invalidateQueries({ queryKey: ['project-configuration-items'] })]);
      setEditing(null); setMessage('Kopplingen är sparad. Befintliga projekt är oförändrade.');
    },
    onError: (error) => setMessage(error instanceof Error ? error.message : 'Kunde inte spara kopplingen.'),
  });
  return <ProtectedPage requireAdmin>
    <PageHeader title="Tjänstetypskopplingar" description="Koppla objektens tjänstetyper till aktivitetstyper. Kopplingen används när ett objekt väljs på ett nytt projekt eller när projektets objekt byts. Befintliga projekt ändras inte automatiskt." />
    <div className="flex flex-col gap-[var(--sk-spacing-16)]">
      {message && <p role="status">{message}</p>}
      {mappings.error || types.error ? <div role="alert">
        <p>Kunde inte läsa kopplingar eller aktivitetstyper.</p>
        <button type="button" className="sk-btn sk-btn-md sk-btn-secondary" onClick={() => { void mappings.refetch(); void types.refetch(); }}>Försök igen</button>
      </div> : <DataTable caption="Tjänstetypskopplingar" rows={mappings.data ?? []} loading={mappings.isPending || types.isPending} columns={[
        { key: 'name', label: 'Tjänstetyp' },
        { key: 'activity_type_id', label: 'Aktivitetstyp', render: (row) => {
          const type = types.data?.find(item => item.id === row.activity_type_id);
          return <span>{type ? `${activityTypeLabel(type)}${type.is_hidden ? ' – dold' : ''}` : 'Ingen koppling'}</span>;
        } },
        { key: 'id', label: 'Åtgärder', sortable: false, render: (row) => <button type="button" className="sk-btn sk-btn-sm sk-btn-secondary" aria-label={`Ändra koppling för ${row.name}`} onClick={() => { setEditing(row); setSelected(row.activity_type_id ?? 'none'); setMessage(''); }}>Ändra</button> },
      ]} />}
      <p className="text-small text-dark-secondary">Utan koppling väljer projektskaparen aktivitetstyp själv. En koppling till en dold aktivitetstyp kan bara användas av administratörer.</p>
    </div>
    <ConfirmDialog show={editing !== null} title="Ändra tjänstetypskoppling" confirmLabel="Spara koppling" loading={save.isPending}
      onCancel={() => { if (!save.isPending) setEditing(null); }}
      onConfirm={() => { if (editing) save.mutate({ id: editing.id, activityTypeId: selected === 'none' ? null : selected }); }}
      message={<div className="flex flex-col gap-[var(--sk-spacing-12)]">
        <p>{editing?.name}</p>
        <label className="sk-form-label" htmlFor="mapping-activity-type">Aktivitetstyp</label>
        <select id="mapping-activity-type" className="sk-form-select sk-form-select-md w-full" value={selected} disabled={save.isPending} onChange={event => setSelected(event.target.value)}>
          <option value="none">Ingen koppling</option>
          {types.data?.map(type => <option key={type.id} value={type.id}>{activityTypeLabel(type)}{type.is_hidden ? ' – dold' : ''}</option>)}
        </select>
        {save.isError && <p role="alert">{message}</p>}
      </div>} />
  </ProtectedPage>;
}
