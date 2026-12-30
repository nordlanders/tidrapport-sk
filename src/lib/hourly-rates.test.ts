import { describe, expect, it } from 'vitest';
import { employmentTypeLabel, parseHourlyRate, rateStatus } from './hourly-rates';

describe('hourly rates', () => {
  it('reads Swedish amounts', () => {
    expect(parseHourlyRate('850')).toBe(850);
    expect(parseHourlyRate('1\u00a0250,50')).toBe(1250.5);
  });
  it.each(['  ', '0', '-5', 'abc', '10,555', '1.250,50', '1000000'])('rejects %s', (value) => {
    expect(() => parseHourlyRate(value)).toThrow();
  });
  it('lets a rate apply until a later one for the same category starts', () => {
    const rate = (employment_type: string, valid_from: string) => ({ employment_type, valid_from });
    const old = rate('employee', '2026-01-01'); const next = rate('employee', '2026-07-01'); const future = rate('employee', '2027-01-01'); const consultant = rate('consultant', '2026-01-01');
    const all = [old, next, future, consultant];
    expect(all.map((item) => rateStatus(item, all, '2026-07-01'))).toEqual(['Tidigare', 'Gäller nu', 'Kommande', 'Gäller nu']);
    expect(rateStatus(old, all, '2026-06-30')).toBe('Gäller nu');
  });
  it('treats a user as employed by default', () => {
    expect(employmentTypeLabel(undefined)).toBe('Anställd');
    expect(employmentTypeLabel('consultant')).toBe('Konsult');
  });
});
