import { describe, expect, it } from 'vitest';
import { getProjectToday, isProjectActive, resolveProjectActive, resolveProjectEndDate } from './project-dates';

describe('project dates', () => {
  it('uses the Stockholm calendar date near midnight', () => {
    expect(getProjectToday(new Date('2026-12-20T23:30:00Z'))).toBe('2026-12-21');
  });
  it('sets the end date automatically when a project is deactivated', () => {
    expect(resolveProjectEndDate(false, '', '2026-12-20')).toBe('2026-12-20');
  });
  it('preserves a manually chosen future end date', () => {
    expect(resolveProjectEndDate(false, '2027-01-31', '2026-12-20')).toBe('2027-01-31');
  });
  it('does not invent an end date for an active project', () => {
    expect(resolveProjectEndDate(true, '', '2026-12-20')).toBeNull();
  });
  it('keeps a future scheduled project active even when previously inactive', () => {
    expect(resolveProjectActive(false, '2027-01-31', '2026-12-20')).toBe(true);
    expect(isProjectActive(true, '2027-01-31', '2026-12-20')).toBe(true);
  });
  it('closes a scheduled project on its end date without another save', () => {
    expect(isProjectActive(true, '2027-01-31', '2027-01-31')).toBe(false);
    expect(isProjectActive(true, '2027-01-31', '2027-02-01')).toBe(false);
    expect(resolveProjectActive(true, '2026-12-20', '2026-12-20')).toBe(false);
  });
  it('preserves manual active status when no closure is scheduled', () => {
    expect(resolveProjectActive(false, '', '2026-12-20')).toBe(false);
    expect(isProjectActive(true, null, '2026-12-20')).toBe(true);
    expect(isProjectActive(false, null, '2026-12-20')).toBe(false);
  });
});