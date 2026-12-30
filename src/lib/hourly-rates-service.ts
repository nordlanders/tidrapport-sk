import { supabase } from '@/integrations/supabase/client';
import type { EmploymentType } from './hourly-rates';

export type HourlyRate = { id: string; name: string; hourly_rate: number | null };

export async function fetchHourlyRates(): Promise<HourlyRate[]> {
  const { data, error } = await supabase.from('hourly_rates').select('id, name, hourly_rate').order('name');
  if (error) throw error;
  return data.map((row) => ({ ...row, hourly_rate: row.hourly_rate === null ? null : Number(row.hourly_rate) }));
}

export async function saveHourlyRate(input: { id: string; rate: number | null }): Promise<void> {
  const { data, error } = await supabase.from('hourly_rates').update({ hourly_rate: input.rate }).eq('id', input.id).select('id');
  if (error) throw new Error('Timpriset kunde inte sparas. Försök igen.');
  if (data.length !== 1) throw new Error('Timpriset kunde inte sparas. Du kan sakna behörighet.');
}

export async function setUserEmploymentType(userId: string, employmentType: EmploymentType): Promise<void> {
  const { data, error } = await supabase.from('profiles').update({ employment_type: employmentType }).eq('id', userId).select('id');
  if (error) throw new Error(error.message);
  if (data.length !== 1) throw new Error('Kategorin kunde inte sparas. Du kan sakna behörighet.');
}
