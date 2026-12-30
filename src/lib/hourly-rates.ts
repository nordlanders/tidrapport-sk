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

export const formatKronor = (amount: number): string => `${formatNumber(amount, 2)} kr`;

export type RateStatus = 'Gäller nu' | 'Kommande' | 'Tidigare';

/** A rate applies from its date until a later rate for the same category takes over. */
export function rateStatus(
  rate: { employment_type: string; valid_from: string },
  all: readonly { employment_type: string; valid_from: string }[],
  today: string,
): RateStatus {
  if (rate.valid_from > today) return 'Kommande';
  const replaced = all.some((other) => other.employment_type === rate.employment_type && other.valid_from > rate.valid_from && other.valid_from <= today);
  return replaced ? 'Tidigare' : 'Gäller nu';
}

const MAX_RATE = 999_999.99;

/** Reads a rate as written in Swedish, for example "1 250,50". */
export function parseHourlyRate(input: string): number {
  const text = input.replace(/\s/g, '').replace(',', '.');
  if (text === '') throw new Error('Ange ett timpris i kronor.');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new Error('Ange timpriset i kronor med högst två decimaler, till exempel 850 eller 850,50.');
  const rate = Number(text);
  if (rate <= 0) throw new Error('Timpriset måste vara högre än 0 kr.');
  if (rate > MAX_RATE) throw new Error('Timpriset är för högt.');
  return rate;
}
