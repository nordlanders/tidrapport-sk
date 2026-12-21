import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));
import { absenceHoursToDays, buildAbsenceSummary } from './absence-summary';

describe('absence summary', () => {
  it('counts eight hours as one day', () => {
    expect(absenceHoursToDays(8)).toBe(1);
    expect(absenceHoursToDays(20)).toBe(2.5);
  });
  it('sums hours and days per reason, largest first', () => {
    const summary = buildAbsenceSummary([
      { absence_reason_id: 'sick', reason_name: 'Sjukdom', total_hours: 4, approved_hours: 4 },
      { absence_reason_id: 'vac', reason_name: 'Semester', total_hours: 40, approved_hours: 16 },
    ]);
    expect(summary.rows.map((row) => [row.name, row.hours, row.days, row.approvedHours])).toEqual([
      ['Semester', 40, 5, 16],
      ['Sjukdom', 4, 0.5, 4],
    ]);
    expect(summary.totalHours).toBe(44);
    expect(summary.totalDays).toBe(5.5);
  });
});
