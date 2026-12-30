import { describe, expect, it } from 'vitest';
import { employmentTypeLabel, parseHourlyRate } from './hourly-rates';

describe('hourly rates', () => {
  it('reads Swedish amounts and treats an empty field as no rate', () => {
    expect(parseHourlyRate('850')).toBe(850);
    expect(parseHourlyRate('1\u00a0250,50')).toBe(1250.5);
    expect(parseHourlyRate('  ')).toBeNull();
  });
  it.each(['0', '-5', 'abc', '10,555', '1.250,50', '1000000'])('rejects %s', (value) => {
    expect(() => parseHourlyRate(value)).toThrow();
  });
  it('treats a user as employed by default', () => {
    expect(employmentTypeLabel(undefined)).toBe('Anställd');
    expect(employmentTypeLabel('consultant')).toBe('Konsult');
  });
});
