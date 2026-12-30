import { supabase } from '@/integrations/supabase/client';
import type { EmploymentType } from './hourly-rates';

export type HourlyRate = { id: string; name: string; employment_type: string; valid_from: string; hourly_rate: number };

export async function fetchHourlyRates(): Promise<HourlyRate[]> {
  const { data, error } = await supabase.from('hourly_rates').select('id, name, employment_type, valid_from, hourly_rate')
    .order('name').order('valid_from', { ascending: false });
  if (error) throw error;
  return data.map((row) => ({ ...row, hourly_rate: Number(row.hourly_rate) }));
}

/** Adds a rate, or changes the one with the given id. The category of an existing rate never changes. */
export async function saveHourlyRate(input: { id: string | null; employmentType: EmploymentType; validFrom: string; rate: number }): Promise<void> {
  const values = { valid_from: input.validFrom, hourly_rate: input.rate };
  const { data, error } = input.id === null
    ? await supabase.from('hourly_rates').insert({ ...values, employment_type: input.employmentType }).select('id')
    : await supabase.from('hourly_rates').update(values).eq('id', input.id).select('id');
  if (error?.code === '23505') throw new Error('Det finns redan ett timpris för kategorin från det datumet.');
  if (error) throw new Error('Timpriset kunde inte sparas. Försök igen.');
  if (data.length !== 1) throw new Error('Timpriset kunde inte sparas. Du kan sakna behörighet.');
}

export async function deleteHourlyRate(id: string): Promise<void> {
  const { data, error } = await supabase.from('hourly_rates').delete().eq('id', id).select('id');
  if (error || data.length !== 1) throw new Error('Timpriset kunde inte tas bort. Ladda om sidan och försök igen.');
}

export async function setUserEmploymentType(userId: string, employmentType: EmploymentType): Promise<void> {
  const { data, error } = await supabase.from('profiles').update({ employment_type: employmentType }).eq('id', userId).select('id');
  if (error) throw new Error(error.message);
  if (data.length !== 1) throw new Error('Kategorin kunde inte sparas. Du kan sakna behörighet.');
}
