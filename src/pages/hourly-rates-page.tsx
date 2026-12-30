import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ProtectedPage from '@/components/layout/ProtectedPage';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, DataTable, PageHeader } from '@/design-system/sundsvall-design-system-e0288b';
import { EMPLOYMENT_TYPES, formatKronor, parseHourlyRate, rateStatus, toEmploymentType, type EmploymentType } from '@/lib/hourly-rates';
import { deleteHourlyRate, fetchHourlyRates, saveHourlyRate, type HourlyRate } from '@/lib/hourly-rates-service';
import { getProjectToday } from '@/lib/project-dates';

interface RateForm { id: string | null; employmentType: EmploymentType; validFrom: string; rate: string }

export function HourlyRatesPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<RateForm | null>(null);
  const [removing, setRemoving] = useState<HourlyRate | null>(null);
  const [message, setMessage] = useState('');
  const rates = useQuery({ queryKey: ['hourly-rates'], queryFn: fetchHourlyRates });
  const all = rates.data ?? [];
  const today = getProjectToday();

  // Amounts elsewhere are built from the rates, so they are read again after a change.
  const refresh = () => Promise.all(['hourly-rates', 'project-cost', 'project-portfolio'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
  const save = useMutation({
    mutationFn: async (values: RateForm) => {
      if (!values.validFrom) throw new Error('Ange från vilket datum priset gäller.');
      await saveHourlyRate({ ...values, rate: parseHourlyRate(values.rate) });
    },
    onSuccess: async () => { await refresh(); setForm(null); setMessage('Timpriset är sparat.'); },
  });
  const remove = useMutation({
    mutationFn: (rate: HourlyRate) => deleteHourlyRate(rate.id),
    onSuccess: async () => { await refresh(); setRemoving(null); setMessage('Timpriset är borttaget.'); },
  });

  function open(values: RateForm) { save.reset(); setMessage(''); setForm(values); }
  function change(values: Partial<RateForm>) { save.reset(); setForm((current) => current && { ...current, ...values }); }

  return <ProtectedPage requireAdmin>
    <PageHeader title="Timpriser" description="Ange timpris i kronor för anställda och konsulter. Ett pris gäller från sitt datum tills ett nyare tar över. Vilken kategori en person tillhör väljer du under Användare." />
    <div className="flex flex-col gap-[var(--sk-spacing-16)]">
      <div>
        <Button type="button" onClick={() => open({ id: null, employmentType: 'employee', validFrom: today, rate: '' })}>Lägg till timpris</Button>
      </div>
      {message && <p role="status">{message}</p>}
      {rates.error ? <div role="alert">
        <p>Kunde inte läsa timpriserna.</p>
        <button type="button" className="sk-btn sk-btn-md sk-btn-secondary" onClick={() => { void rates.refetch(); }}>Försök igen</button>
      </div> : <>
        <DataTable caption="Timpriser" rows={all} loading={rates.isPending} emptyTitle="Inga timpriser" emptyDescription="Lägg till ett timpris för att räkna fram kostnader." columns={[
          { key: 'name', label: 'Kategori' },
          { key: 'valid_from', label: 'Gäller från' },
          { key: 'hourly_rate', label: 'Timpris', render: (row) => <span>{formatKronor(row.hourly_rate)}</span> },
          { key: 'employment_type', label: 'Status', sortable: false, render: (row) => <span>{rateStatus(row, all, today)}</span> },
          { key: 'id', label: 'Åtgärder', sortable: false, render: (row) => <div className="flex flex-wrap gap-[var(--sk-spacing-8)]">
            <button type="button" className="sk-btn sk-btn-sm sk-btn-secondary" aria-label={`Ändra timpris för ${row.name} från ${row.valid_from}`}
              onClick={() => open({ id: row.id, employmentType: toEmploymentType(row.employment_type), validFrom: row.valid_from, rate: String(row.hourly_rate).replace('.', ',') })}>Ändra</button>
            <button type="button" className="sk-btn sk-btn-sm sk-btn-secondary" aria-label={`Ta bort timpris för ${row.name} från ${row.valid_from}`}
              onClick={() => { remove.reset(); setMessage(''); setRemoving(row); }}>Ta bort</button>
          </div> },
        ]} />
        {rates.isSuccess && EMPLOYMENT_TYPES.filter((type) => !all.some((rate) => rate.employment_type === type.value && rate.valid_from <= today)).map((type) => (
          <p key={type.value}>{type.label} saknar timpris i dag. De timmarna får inget belopp.</p>
        ))}
      </>}
    </div>
    <ConfirmDialog show={form !== null} title={form?.id ? 'Ändra timpris' : 'Lägg till timpris'} confirmLabel="Spara timpris" loading={save.isPending}
      onCancel={() => { if (!save.isPending) setForm(null); }}
      onConfirm={() => { if (form) save.mutate(form); }}
      message={form && <div className="flex flex-col gap-[var(--sk-spacing-12)]">
        <label className="sk-form-label" htmlFor="hourly-rate-category">Kategori</label>
        <select id="hourly-rate-category" className="sk-form-select sk-form-select-md w-full" value={form.employmentType} disabled={form.id !== null || save.isPending}
          onChange={(event) => change({ employmentType: toEmploymentType(event.target.value) })}>
          {EMPLOYMENT_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
        </select>
        <label className="sk-form-label" htmlFor="hourly-rate-from">Gäller från</label>
        <input id="hourly-rate-from" type="date" className="sk-form-input sk-form-input-md w-full" value={form.validFrom} disabled={save.isPending} onChange={(event) => change({ validFrom: event.target.value })} />
        <label className="sk-form-label" htmlFor="hourly-rate">Timpris i kronor</label>
        <input id="hourly-rate" type="text" inputMode="decimal" autoComplete="off" className="sk-form-input sk-form-input-md w-full" value={form.rate} disabled={save.isPending}
          aria-invalid={save.isError} onChange={(event) => change({ rate: event.target.value })} />
        {form.id && <p className="text-small text-dark-secondary">Ändringen räknar även om tidigare timmar. Lägg till ett nytt pris om det bara ska gälla framåt.</p>}
        {save.isError && <p role="alert">{save.error.message}</p>}
      </div>} />
    <ConfirmDialog show={removing !== null} variant="error" title="Ta bort timpris" confirmLabel="Ta bort" loading={remove.isPending}
      onCancel={() => { if (!remove.isPending) setRemoving(null); }}
      onConfirm={() => { if (removing) remove.mutate(removing); }}
      message={<div className="flex flex-col gap-[var(--sk-spacing-12)]">
        <p>Priset för {removing?.name} från {removing?.valid_from} tas bort. Timmarna räknas då med det föregående priset, eller får inget belopp om det saknas.</p>
        {remove.isError && <p role="alert">{remove.error.message}</p>}
      </div>} />
  </ProtectedPage>;
}
