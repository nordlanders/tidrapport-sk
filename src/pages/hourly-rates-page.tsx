import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { ConfirmDialog, DataTable, PageHeader } from '@/design-system/sundsvall-design-system-e0288b';
import { formatHourlyRate, parseHourlyRate } from '@/lib/hourly-rates';
import { fetchHourlyRates, saveHourlyRate, type HourlyRate } from '@/lib/hourly-rates-service';

export function HourlyRatesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<HourlyRate | null>(null);
  const [value, setValue] = useState('');
  const [message, setMessage] = useState('');
  const rates = useQuery({ queryKey: ['hourly-rates'], queryFn: fetchHourlyRates });
  const save = useMutation({
    mutationFn: async (rate: HourlyRate) => saveHourlyRate({ id: rate.id, rate: parseHourlyRate(value) }),
    onSuccess: async (_result, rate) => {
      await queryClient.invalidateQueries({ queryKey: ['hourly-rates'] });
      setEditing(null);
      setMessage(`Timpriset för ${rate.name.toLocaleLowerCase('sv-SE')} är sparat.`);
    },
  });

  return <ProtectedPage requireAdmin>
    <PageHeader title="Timpriser" description="Ange timpris i kronor för anställda och konsulter. Vilken kategori en person tillhör väljer du under Användare." />
    <div className="flex flex-col gap-[var(--sk-spacing-16)]">
      {message && <p role="status">{message}</p>}
      {rates.error ? <div role="alert">
        <p>Kunde inte läsa timpriserna.</p>
        <button type="button" className="sk-btn sk-btn-md sk-btn-secondary" onClick={() => { void rates.refetch(); }}>Försök igen</button>
      </div> : <DataTable caption="Timpriser" rows={rates.data ?? []} loading={rates.isPending} columns={[
        { key: 'name', label: 'Kategori' },
        { key: 'hourly_rate', label: 'Timpris', render: (row) => <span>{formatHourlyRate(row.hourly_rate)}</span> },
        { key: 'id', label: 'Åtgärder', sortable: false, render: (row) => <button type="button" className="sk-btn sk-btn-sm sk-btn-secondary" aria-label={`Ändra timpris för ${row.name}`}
          onClick={() => { save.reset(); setMessage(''); setValue(row.hourly_rate === null ? '' : String(row.hourly_rate).replace('.', ',')); setEditing(row); }}>Ändra</button> },
      ]} />}
    </div>
    <ConfirmDialog show={editing !== null} title="Ändra timpris" confirmLabel="Spara timpris" loading={save.isPending}
      onCancel={() => { if (!save.isPending) setEditing(null); }}
      onConfirm={() => { if (editing) save.mutate(editing); }}
      message={<div className="flex flex-col gap-[var(--sk-spacing-12)]">
        <p>{editing?.name}</p>
        <label className="sk-form-label" htmlFor="hourly-rate">Timpris i kronor</label>
        <input id="hourly-rate" type="text" inputMode="decimal" autoComplete="off" className="sk-form-input sk-form-input-md w-full" value={value} disabled={save.isPending}
          aria-describedby="hourly-rate-help" aria-invalid={save.isError} onChange={(event) => { setValue(event.target.value); save.reset(); }} />
        <p id="hourly-rate-help" className="text-small text-dark-secondary">Lämna fältet tomt om inget pris ska gälla.</p>
        {save.isError && <p role="alert">{save.error.message}</p>}
      </div>} />
  </ProtectedPage>;
}
