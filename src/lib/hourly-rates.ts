import { formatNumber } from './format-number';

export type EmploymentType = 'employee' | 'consultant';

export const EMPLOYMENT_TYPES: readonly { value: EmploymentType; label: string }[] = [
  { value: 'employee', label: 'Anställd' },
  { value: 'consultant', label: 'Konsult' },
];

/** Everyone is an employee unless an administrator has said otherwise. */
export const toEmploymentType = (value: string | null | undefined): EmploymentType => (value === 'consultant' ? 'consultant' : 'employee');

export const employmentTypeLabel = (value: string | null | undefined): string =>
  toEmploymentType(value) === 'consultant' ? 'Konsult' : 'Anställd';

export const formatHourlyRate = (rate: number | null): string => (rate === null ? 'Inget pris angivet' : `${formatNumber(rate, 2)} kr`);

const MAX_RATE = 999_999.99;

/** Reads a rate as written in Swedish, for example "1 250,50". An empty field means no rate. */
export function parseHourlyRate(input: string): number | null {
  const text = input.replace(/\s/g, '').replace(',', '.');
  if (text === '') return null;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new Error('Ange timpriset i kronor med högst två decimaler, till exempel 850 eller 850,50.');
  const rate = Number(text);
  if (rate <= 0) throw new Error('Timpriset måste vara högre än 0 kr. Lämna fältet tomt om inget pris ska gälla.');
  if (rate > MAX_RATE) throw new Error('Timpriset är för högt.');
  return rate;
}
