import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DataTable, PageHeader } from '@/design-system/sundsvall-design-system-e0288b';
import { activityAudienceLabel } from '@/lib/activity-groups';
import { fetchObjectActivities, saveObjectActivities } from '@/lib/object-activities-service';

export function ObjectActivitiesPage() {
  const queryClient = useQueryClient();
  // Null until the administrator changes something; the saved choice is shown until then.
  const [draft, setDraft] = useState<string[] | null>(null);
  const [message, setMessage] = useState('');
  const activities = useQuery({ queryKey: ['object-activities'], queryFn: fetchObjectActivities });
  const saved = (activities.data ?? []).filter(activity => activity.is_object_default).map(activity => activity.id);
  const selected = draft ?? saved;
  const save = useMutation({
    mutationFn: () => saveObjectActivities(saved, selected),
    onSuccess: () => setMessage('Aktiviteterna är sparade.'),
    onError: (error) => setMessage(error instanceof Error ? error.message : 'Aktiviteterna kunde inte sparas.'),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ['object-activities'] });
      setDraft(null);
    },
  });

  return <ProtectedPage requireAdmin>
    <PageHeader title="Aktiviteter giltiga för objekt och CI" description="Välj vilka aktiviteter som ska kunna användas när någon rapporterar tid på ett objekt eller en CI-post. Valet gäller alla objekt och CI-poster." />
    <div className="flex flex-col gap-[var(--sk-spacing-16)]">
      {activities.error ? <div role="alert">
        <p>Kunde inte läsa aktiviteterna.</p>
        <button type="button" className="sk-btn sk-btn-md sk-btn-secondary" onClick={() => { void activities.refetch(); }}>Försök igen</button>
      </div> : <>
        {activities.isSuccess && <p className="text-small text-dark-secondary">
          {selected.length === 0
            ? 'Ingen aktivitet är vald. Då går det att använda alla aktiviteter som inte är låsta till specifika projekt.'
            : `${selected.length} av ${activities.data.length} aktiva aktiviteter är valda. Användargruppen på aktiviteten gäller fortfarande.`}
        </p>}
        <DataTable caption="Aktiviteter giltiga för objekt och CI" rows={activities.data ?? []} pageSize={100} loading={activities.isPending} columns={[
          { key: 'name', label: 'Aktivitet' },
          { key: 'id', label: 'Giltig för objekt', sortable: false, render: (row) => <Checkbox aria-label={`Aktivitet giltig för objekt: ${row.name}`} checked={selected.includes(row.id)} disabled={save.isPending}
            onCheckedChange={(checked) => { setMessage(''); setDraft(checked === true ? [...selected, row.id] : selected.filter(id => id !== row.id)); }} /> },
          { key: 'description', label: 'Beskrivning', render: (row) => <span>{row.description || '–'}</span> },
          { key: 'audience', label: 'Användargrupp', render: (row) => <span>{activityAudienceLabel(row.audience)}</span> },
        ]} />
        <div className="flex flex-wrap items-center gap-[var(--sk-spacing-12)]">
          <Button type="button" disabled={draft === null || save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Sparar…' : 'Spara'}</Button>
          <Button type="button" variant="outline" disabled={draft === null || save.isPending} onClick={() => { setDraft(null); setMessage(''); }}>Ångra</Button>
          {message && <p role="status">{message}</p>}
        </div>
      </>}
    </div>
  </ProtectedPage>;
}
